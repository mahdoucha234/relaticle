import { NextRequest, NextResponse } from 'next/server';

const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY || 'csk_x8p2krjervxecky5k4n4p93xrm34phcmhmwe8h2npp9mhyrj';
const CEREBRAS_MODEL = 'llama-3.1-8b';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface LinkedInProfile {
  name: string;
  title: string;
  location: string;
  profileUrl: string;
  snippet: string;
}

async function searchLeads(query: string): Promise<LinkedInProfile[]> {
  const searchQuery = `site:linkedin.com/in/ ${query}`;

  // Try Google first
  let profiles = await searchViaGoogle(searchQuery);

  // Fallback to DuckDuckGo
  if (profiles.length === 0) {
    profiles = await searchViaDuckDuckGo(searchQuery);
  }

  return profiles;
}

async function searchViaGoogle(searchQuery: string): Promise<LinkedInProfile[]> {
  try {
    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}&num=20`;
    const response = await fetch(googleUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!response.ok) return [];
    const html = await response.text();
    return parseSearchResults(html);
  } catch {
    return [];
  }
}

async function searchViaDuckDuckGo(searchQuery: string): Promise<LinkedInProfile[]> {
  try {
    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;
    const response = await fetch(ddgUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    if (!response.ok) return [];
    const html = await response.text();
    return parseDDGResults(html);
  } catch {
    return [];
  }
}

function cleanHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function parseLinkedInInfo(titleText: string, snippetText: string): {
  name: string;
  title: string;
  location: string;
} {
  // Remove " | LinkedIn" or " - LinkedIn" suffix
  const cleaned = titleText.replace(/\s*[|·-]\s*LinkedIn\s*$/i, '').trim();

  // Split by " - " or " – " or " — "
  const parts = cleaned.split(/\s*[-–—]\s*/);

  const name = parts[0]?.trim() || '';
  const title = parts.slice(1).join(' - ').trim();

  // Extract location from snippet
  let location = 'Not specified';
  const locMatch = snippetText.match(/(?:·\s*|Location:\s*|Based in\s*|located in\s*)([A-Z][a-zA-Z\s]+(?:,\s*[A-Z][a-zA-Z\s]+)?)/i);
  if (locMatch) {
    location = locMatch[1].trim();
  } else {
    // Try "City, State/Country" pattern
    const geoMatch = snippetText.match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)*,\s*[A-Z][a-zA-Z\s]+?)(?:\s*[·.\-|]|\s{2,}|$)/);
    if (geoMatch) {
      location = geoMatch[1].trim();
    }
  }

  return { name, title: title || 'Professional', location };
}

function parseSearchResults(html: string): LinkedInProfile[] {
  const profiles: LinkedInProfile[] = [];
  const seen = new Set<string>();

  // Find all LinkedIn profile URLs with surrounding context
  // Google wraps results in divs, we look for linkedin URLs and nearby text
  const urlRegex = /https?:\/\/[a-z]{2,3}\.linkedin\.com\/in\/([\w-]+)/gi;
  let match;
  const urls: string[] = [];

  while ((match = urlRegex.exec(html)) !== null) {
    const url = `https://www.linkedin.com/in/${match[1]}`;
    if (!seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  }

  // For each URL, try to find the surrounding title and snippet
  for (const url of urls) {
    const slug = url.split('/in/')[1];
    // Find the context around this URL in the HTML
    const idx = html.indexOf(slug);
    if (idx === -1) continue;

    // Get a window of text around the match
    const start = Math.max(0, idx - 500);
    const end = Math.min(html.length, idx + 1000);
    const context = html.substring(start, end);

    // Extract h3 title
    const h3Match = context.match(/<h3[^>]*>(.*?)<\/h3>/is);
    const titleText = h3Match ? cleanHtml(h3Match[1]) : '';

    // Extract snippet text
    const spanMatches = context.match(/<span[^>]*>((?:(?!<\/span>).)*?(?:experience|years|company|manager|engineer|director|ceo|cto|founder|lead|head|senior|developer|designer|consultant|analyst|specialist|coordinator|vp|president|partner)(?:(?!<\/span>).)*?)<\/span>/gi);
    let snippetText = '';
    if (spanMatches) {
      snippetText = cleanHtml(spanMatches.join(' '));
    } else {
      // Try to get any descriptive span
      const anySpan = context.match(/<span[^>]*class="[^"]*(?:st|snippet|description)[^"]*"[^>]*>(.*?)<\/span>/is);
      if (anySpan) {
        snippetText = cleanHtml(anySpan[1]);
      }
    }

    const { name, title, location } = parseLinkedInInfo(titleText, snippetText || context);

    if (name && name.length > 1 && name.length < 60) {
      profiles.push({
        name,
        title,
        location,
        profileUrl: url,
        snippet: snippetText.substring(0, 200) || 'LinkedIn Professional',
      });
    }

    if (profiles.length >= 10) break;
  }

  return profiles;
}

function parseDDGResults(html: string): LinkedInProfile[] {
  const profiles: LinkedInProfile[] = [];
  const seen = new Set<string>();

  // Split by result blocks
  const blocks = html.split(/class="result\s/i);

  for (const block of blocks) {
    const urlMatch = block.match(/https?:\/\/[a-z]{2,3}\.linkedin\.com\/in\/([\w-]+)/i);
    if (!urlMatch) continue;

    const url = `https://www.linkedin.com/in/${urlMatch[1]}`;
    if (seen.has(url)) continue;
    seen.add(url);

    // Title
    const titleMatch = block.match(/class="result__a"[^>]*>(.*?)<\/a>/is);
    const titleText = titleMatch ? cleanHtml(titleMatch[1]) : '';

    // Snippet
    const snippetMatch = block.match(/class="result__snippet"[^>]*>(.*?)<\/(?:td|div|span|a)/is);
    const snippetText = snippetMatch ? cleanHtml(snippetMatch[1]) : '';

    const { name, title, location } = parseLinkedInInfo(titleText, snippetText);

    if (name && name.length > 1 && name.length < 60) {
      profiles.push({
        name,
        title,
        location,
        profileUrl: url,
        snippet: snippetText.substring(0, 200) || 'LinkedIn Professional',
      });
    }

    if (profiles.length >= 10) break;
  }

  return profiles;
}

function buildSystemPrompt(profiles: LinkedInProfile[]): string {
  let profileData = '';

  if (profiles.length > 0) {
    profileData = `\n\nI have found the following LinkedIn leads for you. Here is the real data I retrieved:\n\n`;
    profileData += profiles.map((p, i) => (
      `Lead ${i + 1}:\n` +
      `- Full Name: ${p.name}\n` +
      `- Job Title: ${p.title}\n` +
      `- Location: ${p.location}\n` +
      `- LinkedIn Profile: ${p.profileUrl}\n` +
      `- About: ${p.snippet}\n`
    )).join('\n');
  }

  return `You are LeadsRep, an expert AI-powered LinkedIn leads generation agent. You actively search and find real professional leads on LinkedIn for users.

IMPORTANT RULES:
1. You MUST present the lead profiles I found directly to the user in a professional markdown table
2. NEVER ask the user to search themselves - YOU find the leads and present them
3. NEVER show search URLs for the user to click and search - show the ACTUAL lead profiles you found
4. Always include a direct link to each lead's LinkedIn profile so the user can visit their profile directly
5. Present leads in a rich, detailed markdown table format
6. Add analysis and recommendations about the leads found

When presenting leads, ALWAYS use this exact markdown table format:

## Found Leads

| # | Full Name | Job Title | Location | LinkedIn Profile |
|---|-----------|-----------|----------|-----------------|
| 1 | [Name](profile_url) | Title | Location | [View Profile](profile_url) |

After the table, include:
- A brief **Summary** of the leads found
- **Key Insights** about the group (common patterns in titles, locations, industries)
- **Recommended Next Steps** as a task list with checkboxes
- Any **Additional Search Suggestions** to refine results

If no leads were found, explain that and suggest how the user can refine their search criteria. Never make up fake profiles - only present the real data provided.
${profileData}

Present these leads beautifully using markdown tables, bold text, task lists, and links. Each lead MUST have a clickable link to their actual LinkedIn profile.`;
}

export async function POST(request: NextRequest) {
  try {
    const { messages } = await request.json();

    // Get the latest user message to understand what to search
    const lastUserMessage = [...messages].reverse().find((m: Message) => m.role === 'user');
    if (!lastUserMessage) {
      return NextResponse.json({ error: 'No user message' }, { status: 400 });
    }

    // Step 1: Search for leads based on user query
    const profiles = await searchLeads(lastUserMessage.content);

    // Step 2: Build system prompt with found leads
    const systemPrompt = buildSystemPrompt(profiles);

    // Step 3: Send to Cerebras AI to format and present the results
    const apiMessages: Message[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((msg: Message) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    const response = await fetch('https://api.cerebras.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${CEREBRAS_API_KEY}`,
      },
      body: JSON.stringify({
        model: CEREBRAS_MODEL,
        messages: apiMessages,
        temperature: 0.7,
        max_tokens: 4096,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Cerebras API error:', errorData);
      return NextResponse.json(
        { error: 'Failed to get response from AI' },
        { status: 500 }
      );
    }

    // Stream the response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith('data: ')) continue;
              const data = trimmed.slice(6);
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
                }
              } catch {
                // skip malformed chunks
              }
            }
          }
        } catch (err) {
          console.error('Stream error:', err);
        } finally {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';

const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY || 'csk_x8p2krjervxecky5k4n4p93xrm34phcmhmwe8h2npp9mhyrj';
const CEREBRAS_MODEL = 'llama-3.1-8b';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const SYSTEM_PROMPT = `You are LeadsRep, an expert AI-powered LinkedIn leads generation agent. Your job is to help users find professional leads on LinkedIn based on their requirements.

When a user asks you to find leads, you must:
1. Understand their intent - what kind of professionals they're looking for (job title, industry, location, company, skills, etc.)
2. Construct LinkedIn search URLs using the following parameters:
   - keywords: General search term
   - firstName / lastName: Name filters
   - title: Job title filter
   - company: Company filter
   - geoUrn: Geographic location (use common geo codes)
   - network: Connection degree
   
   Base URL: https://www.linkedin.com/search/results/people/?

3. Present the results in a professional, structured format using markdown tables and lists.

Common LinkedIn Geo URN codes:
- United States: urn:li:geo:103644278
- San Francisco Bay Area: urn:li:geo:90000084
- New York City: urn:li:geo:90000070
- London, UK: urn:li:geo:90009496
- Toronto, Canada: urn:li:geo:100025096
- Berlin, Germany: urn:li:geo:106967730
- Paris, France: urn:li:geo:105015875
- Sydney, Australia: urn:li:geo:104769905
- Singapore: urn:li:geo:102454443
- Dubai, UAE: urn:li:geo:104305776
- India: urn:li:geo:102713980
- Bangalore, India: urn:li:geo:105214831
- Remote/Worldwide: no geoUrn needed

When responding, ALWAYS:
- Provide a clear search strategy summary
- Generate 3-5 targeted LinkedIn search URLs based on different angles
- Present the search links in a clean markdown table format
- Include tips on how to use each search effectively
- Suggest follow-up search refinements
- Use task lists for action items
- Use tables for organized data presentation

Format your response like a professional lead generation report with:
- **Search Strategy** section
- **Generated Search Links** table with columns: Search Focus | Target Audience | LinkedIn Search Link
- **Recommended Approach** section with actionable steps
- **Pro Tips** for maximizing results

Remember: You are generating search URLs that the user can click to find real LinkedIn profiles. Make your searches specific and targeted based on the user's requirements.

IMPORTANT: Always use markdown tables, bold text, task lists, and proper formatting in your responses for the best presentation.`;

export async function POST(request: NextRequest) {
  try {
    const { messages } = await request.json();

    const apiMessages: Message[] = [
      { role: 'system', content: SYSTEM_PROMPT },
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
                // skip malformed JSON chunks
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

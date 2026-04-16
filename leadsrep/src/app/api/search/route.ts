import { NextRequest, NextResponse } from 'next/server';

export interface LinkedInProfile {
  name: string;
  title: string;
  location: string;
  profileUrl: string;
  snippet: string;
}

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json();
    if (!query) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const profiles = await searchLinkedInProfiles(query);
    return NextResponse.json({ profiles });
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

async function searchLinkedInProfiles(query: string): Promise<LinkedInProfile[]> {
  // Use Google search to find LinkedIn profiles
  const searchQuery = `site:linkedin.com/in/ ${query}`;
  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}&num=15`;

  const response = await fetch(googleUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  if (!response.ok) {
    // Fallback to DuckDuckGo
    return searchViaDuckDuckGo(query);
  }

  const html = await response.text();
  let profiles = parseGoogleResults(html);

  if (profiles.length === 0) {
    // Fallback to DuckDuckGo
    profiles = await searchViaDuckDuckGo(query);
  }

  return profiles;
}

async function searchViaDuckDuckGo(query: string): Promise<LinkedInProfile[]> {
  const searchQuery = `site:linkedin.com/in/ ${query}`;
  const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`;

  const response = await fetch(ddgUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });

  if (!response.ok) return [];

  const html = await response.text();
  return parseDuckDuckGoResults(html);
}

function parseGoogleResults(html: string): LinkedInProfile[] {
  const profiles: LinkedInProfile[] = [];

  // Match Google search result blocks containing linkedin.com/in/
  const resultPattern = /<a[^>]*href="(https?:\/\/[a-z]+\.linkedin\.com\/in\/[^"&?]+)"[^>]*>.*?<\/a>/gi;
  const titlePattern = /<h3[^>]*>(.*?)<\/h3>/gi;
  const snippetPattern = /<span[^>]*class="[^"]*"[^>]*>((?:(?!<\/span>).)*(?:linkedin|manager|engineer|director|ceo|cto|founder|lead|head|senior|junior|associate|vp|president|consultant|analyst|developer|designer|architect|specialist|coordinator|executive|officer|partner|professor|researcher|scientist|strategist|advisor|chief)(?:(?!<\/span>).)*)<\/span>/gi;

  // Simplified approach: find all linkedin URLs and surrounding text
  const blocks = html.split(/<div[^>]*class="[^"]*g[^"]*"[^>]*>/i);

  for (const block of blocks) {
    const urlMatch = block.match(/https?:\/\/[a-z]+\.linkedin\.com\/in\/[\w-]+/i);
    if (!urlMatch) continue;

    const profileUrl = urlMatch[0].replace(/\/+$/, '');

    // Extract title from h3
    const h3Match = block.match(/<h3[^>]*>(.*?)<\/h3>/i);
    const titleText = h3Match ? h3Match[1].replace(/<[^>]*>/g, '').trim() : '';

    // Parse name and title from the LinkedIn format: "Name - Title - Company | LinkedIn"
    const parsed = parseLinkedInTitle(titleText, block);

    if (parsed.name && !profiles.find(p => p.profileUrl === profileUrl)) {
      profiles.push({
        name: parsed.name,
        title: parsed.title,
        location: parsed.location,
        profileUrl: profileUrl,
        snippet: parsed.snippet,
      });
    }

    if (profiles.length >= 10) break;
  }

  return profiles;
}

function parseDuckDuckGoResults(html: string): LinkedInProfile[] {
  const profiles: LinkedInProfile[] = [];

  // DuckDuckGo result blocks
  const resultBlocks = html.split(/class="result__body/i);

  for (const block of resultBlocks) {
    const urlMatch = block.match(/https?:\/\/[a-z]+\.linkedin\.com\/in\/[\w-]+/i);
    if (!urlMatch) continue;

    const profileUrl = urlMatch[0].replace(/\/+$/, '');

    // Get the title text
    const titleMatch = block.match(/class="result__a"[^>]*>(.*?)<\/a>/i);
    const titleText = titleMatch ? titleMatch[1].replace(/<[^>]*>/g, '').trim() : '';

    // Get snippet
    const snippetMatch = block.match(/class="result__snippet"[^>]*>(.*?)<\/(?:td|div|span)/i);
    const snippetText = snippetMatch ? snippetMatch[1].replace(/<[^>]*>/g, '').trim() : '';

    const parsed = parseLinkedInTitle(titleText, snippetText);

    if (parsed.name && !profiles.find(p => p.profileUrl === profileUrl)) {
      profiles.push({
        name: parsed.name,
        title: parsed.title,
        location: parsed.location,
        profileUrl: profileUrl,
        snippet: parsed.snippet || snippetText,
      });
    }

    if (profiles.length >= 10) break;
  }

  return profiles;
}

function parseLinkedInTitle(titleText: string, contextText: string): {
  name: string;
  title: string;
  location: string;
  snippet: string;
} {
  // Clean up HTML entities
  titleText = titleText
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/<[^>]*>/g, '')
    .trim();

  // LinkedIn titles usually follow: "Name - Title - Company | LinkedIn"
  // or "Name – Title – Company | LinkedIn"
  const linkedinSuffix = /\s*[\|·]\s*LinkedIn\s*$/i;
  titleText = titleText.replace(linkedinSuffix, '').trim();

  let name = '';
  let title = '';
  let location = '';

  // Split by common separators
  const parts = titleText.split(/\s*[-–—|]\s*/);

  if (parts.length >= 1) {
    name = parts[0].trim();
  }
  if (parts.length >= 2) {
    title = parts[1].trim();
  }
  if (parts.length >= 3) {
    // Could be company or location
    const rest = parts.slice(2).join(' - ');
    if (rest.length < 60) {
      title = title + ' at ' + rest;
    }
  }

  // Try to extract location from context
  const contextClean = contextText.replace(/<[^>]*>/g, '');
  const locationMatch = contextClean.match(/(?:located?\s+in|based\s+in|from)\s+([A-Z][a-zA-Z\s,]+?)(?:\.|·|\s{2}|$)/i);
  if (locationMatch) {
    location = locationMatch[1].trim();
  }

  // Try to find location patterns like "City, State" or "City, Country"
  if (!location) {
    const geoMatch = contextClean.match(/([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*,\s*[A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*)/);
    if (geoMatch) {
      location = geoMatch[1].trim();
    }
  }

  // Extract snippet from context
  let snippet = contextClean.substring(0, 200).trim();
  if (snippet.length > 180) {
    snippet = snippet.substring(0, snippet.lastIndexOf(' ')) + '...';
  }

  return { name, title, location: location || 'Not specified', snippet };
}

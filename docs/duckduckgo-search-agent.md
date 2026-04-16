# DuckDuckGo AI Search Agent

An AI-powered search specialist agent built with LangChain, DuckDuckGo Search, and Cerebras AI (Llama 3.1 8B).

## Repository

- **GitHub**: https://github.com/mahdi1234-hub/duckduckgo
- **Live Demo**: https://duckduckgo-teal.vercel.app

## Architecture

```
User Query -> Client (Next.js)
                |
                +--> Edge Search API (/api/search) -> DuckDuckGo HTML Scraping
                |         |
                |    Search Results
                |         |
                +--> Chat API (/api/chat)
                      |
                      +--> LangChain DuckDuckGo Tool (server-side fallback)
                      +--> Cerebras AI (Llama 3.1 8B)
                      |
                      v
                Structured Markdown Response
                      |
                      v
                React UI (react-markdown + remark-gfm)
```

### Hybrid Search Strategy

The agent uses a multi-layer search strategy:

1. **Client-side search** via Edge API (`/api/search`) - searches DuckDuckGo HTML/Lite endpoints from edge locations
2. **Server-side fallback** using `@langchain/community` DuckDuckGo tool with retry logic
3. **Graceful degradation** - if all search methods are blocked (e.g., from cloud IPs), the AI provides responses based on its training knowledge

DuckDuckGo blocks requests from most cloud provider IPs. From real user browsers, the search works reliably. The agent performs 3 distinct searches per query:
- Main topic search
- Latest news, blogs, and updates
- Videos, research papers, and reports

## Tech Stack

| Technology | Purpose |
|------------|---------|
| Next.js 16 (App Router) | Framework |
| LangChain | AI orchestration |
| DuckDuckGo Search (`@langchain/community` + custom scraper) | Real-time web search |
| Cerebras AI (Llama 3.1 8B) | LLM for analysis |
| react-markdown + remark-gfm | Rich markdown rendering |
| Tailwind CSS v4 | Styling |
| Vercel (Edge + Serverless) | Deployment |

## Features

- Real-time web search via DuckDuckGo (no API key needed for search)
- Multi-source coverage: news, articles, blogs, videos, PDFs
- AI-enhanced analysis with Cerebras Llama 3.1 8B
- Rich GFM markdown output: tables, task lists, footnotes, strikethrough, autolinks
- Clickable source links with external link icons
- Follow-up suggestions after each response
- Etheria-inspired UI design with smooth animations and warm stone palette
- Custom markdown rendering with styled tables, code blocks, blockquotes
- Typing indicator with search progress badges (News, Articles, Blogs, Videos, Reports, Updates)

## Response Structure

Every response includes:
1. **Overview** - Topic summary
2. **Top News** - Latest news with dates and links
3. **Key Findings** - Bullet points from multiple sources
4. **Blogs & Articles** - Links to relevant content
5. **Videos & Media** - YouTube and multimedia links
6. **Official Announcements** - Company/org updates
7. **Data & Reports** - PDFs, research, whitepapers
8. **Analysis** - AI synthesis with comparison table
9. **Sources** - Numbered list of all URLs
10. **Suggested Follow-ups** - 5 related questions

# DuckDuckGo AI Search Agent

An AI-powered search specialist agent built with LangChain, DuckDuckGo Search, and Cerebras AI (Llama 3.1 8B).

## Repository

- **GitHub**: https://github.com/mahdi1234-hub/duckduckgo
- **Live Demo**: https://duckduckgo-teal.vercel.app

## Architecture

```
User Query -> Next.js API Route -> DuckDuckGo Search (3 parallel searches)
                                        |
                                        v
                              Search Results Context
                                        |
                                        v
                              Cerebras AI (Llama 3.1 8B)
                                        |
                                        v
                              Structured Markdown Response
                                        |
                                        v
                              React UI (react-markdown + remark-gfm)
```

## Tech Stack

| Technology | Purpose |
|------------|---------|
| Next.js 16 (App Router) | Framework |
| LangChain | AI orchestration |
| DuckDuckGo Search (`@langchain/community`) | Real-time web search |
| Cerebras AI (Llama 3.1 8B) | LLM for analysis |
| react-markdown + remark-gfm | Rich markdown rendering |
| Tailwind CSS v4 | Styling |
| Vercel | Deployment |

## Features

- Real-time web search via DuckDuckGo (no API key needed for search)
- Multi-source coverage: news, articles, blogs, videos, PDFs
- AI-enhanced analysis with Cerebras Llama 3.1 8B
- Rich GFM markdown output: tables, task lists, footnotes, strikethrough, autolinks
- Clickable source links opening in new tabs
- Follow-up suggestions after each response
- Etheria-inspired UI design with smooth animations and warm stone palette

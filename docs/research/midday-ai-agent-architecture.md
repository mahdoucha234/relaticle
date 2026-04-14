# Midday AI Agent -- End-to-End Architecture Analysis

> Source: [midday-ai/midday](https://github.com/midday-ai/midday) (cloned and read at commit depth 1, April 2026)

This document dissects how the Midday SaaS product builds its full AI assistant -- from the LLM call on the server, through the streaming protocol, all the way to the animated markdown rendering in the browser. It is written as a reference for the Relaticle team.

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [LLM Provider and Model Selection](#2-llm-provider-and-model-selection)
3. [The Agent Runtime (Server)](#3-the-agent-runtime-server)
4. [Tool System via MCP (Model Context Protocol)](#4-tool-system-via-mcp-model-context-protocol)
5. [Tool Selection with Embeddings (Toolpick)](#5-tool-selection-with-embeddings-toolpick)
6. [System Prompt Engineering](#6-system-prompt-engineering)
7. [Streaming Protocol and Transport](#7-streaming-protocol-and-transport)
8. [Frontend Chat Architecture](#8-frontend-chat-architecture)
9. [Streaming Markdown Rendering (Streamdown)](#9-streaming-markdown-rendering-streamdown)
10. [Tool Call UI and Generative UI Patterns](#10-tool-call-ui-and-generative-ui-patterns)
11. [Cache Invalidation after Tool Mutations](#11-cache-invalidation-after-tool-mutations)
12. [External Service Integration (Composio)](#12-external-service-integration-composio)
13. [Multi-Platform Bot Runtime](#13-multi-platform-bot-runtime)
14. [Insights Package (Background AI Content)](#14-insights-package-background-ai-content)
15. [Evaluation and Testing](#15-evaluation-and-testing)
16. [Key Dependencies and Versions](#16-key-dependencies-and-versions)
17. [Takeaways for Relaticle](#17-takeaways-for-relaticle)

---

## 1. High-Level Architecture

```
Browser (Next.js Dashboard)          API Server (Hono on Railway)
================================     ================================
                                     
  ChatProvider (React Context)  -->  POST /chat  (Hono route)
    useChat() from @ai-sdk/react       |
    DefaultChatTransport               v
        |                          Build system prompt
        |                          Convert UI messages -> model messages
        |                          Rate limiting (hono-rate-limiter)
        v                              |
  UIMessageStream  <--  SSE  <--   createUIMessageStream
                                       |
                                   streamMiddayAssistant()
                                       |
                                   ToolLoopAgent (ai SDK)
                                       |  model: gpt-4.1-mini
                                       |  tools: MCP tools + Composio + web_search
                                       |  prepareStep: toolpick embedding selection
                                       |  stopWhen: stepCountIs(10)
                                       |  smoothStream()
                                       |
                                   MCP Server (in-process via InMemoryTransport)
                                       |  108+ tools across 16 domains
                                       |  transactions, invoices, customers, etc.
                                       v
                                   Supabase/Postgres DB
```

The architecture is a **server-side agent loop** that streams results back to the client. There is no client-side AI processing. The entire agent orchestration happens on the API server.

---

## 2. LLM Provider and Model Selection

Midday uses **OpenAI** as the primary LLM provider through the Vercel AI SDK.

### Models Used

| Purpose | Model | Package |
|---------|-------|---------|
| **Main chat agent** | `gpt-4.1-mini` | `@ai-sdk/openai` |
| **Chat title generation** | `gpt-4o-mini` | `@ai-sdk/openai` |
| **Tool index embeddings** | `text-embedding-3-small` | `@ai-sdk/openai` |
| **Insights content generation** | OpenAI (configurable model) | `@ai-sdk/openai` (via `createOpenAI`) |
| **Web search** | `openai.tools.webSearch()` | Built-in OpenAI tool |

Key configuration from `apps/api/src/chat/assistant-runtime.ts`:

```typescript
const agent = new ToolLoopAgent({
  model: openai("gpt-4.1-mini"),
  // ...
});
```

The `@ai-sdk/openai` version is pinned at `3.0.48` via the workspace catalog in the root `package.json`.

---

## 3. The Agent Runtime (Server)

File: `apps/api/src/chat/assistant-runtime.ts`

The agent uses the **`ToolLoopAgent`** class from the Vercel `ai` SDK. This is a loop-based agent that:

1. Sends messages + tools to the LLM
2. If the LLM returns tool calls, executes them
3. Feeds tool results back to the LLM
4. Repeats until the LLM produces a text response or the step limit is reached

```typescript
import { smoothStream, stepCountIs, ToolLoopAgent } from "ai";

const agent = new ToolLoopAgent({
  model: openai("gpt-4.1-mini"),
  instructions: systemPrompt,
  tools: {
    ...mcpTools,           // 108+ MCP tools
    ...composioMetaTools,  // External app integrations
    search_tools: getSearchTool(),  // Semantic tool search
    web_search: openai.tools.webSearch({...}),  // Real-time web search
  },
  prepareStep: buildPrepareStep({
    maxTools: 12,
    alwaysActive: ["web_search", "search_tools", ...composioToolNames],
  }),
  stopWhen: stepCountIs(10),  // Max 10 tool-use loops
  onFinish: closeClient,
});

const result = await agent.stream({
  messages: modelMessages,
  experimental_transform: smoothStream(),  // Character-by-character smoothing
});
```

### Key design decisions:
- **`smoothStream()`** -- Transforms chunked token output into character-by-character streaming for smoother UI animation
- **`stepCountIs(10)`** -- Hard limit of 10 agent loop iterations to prevent runaway tool calls
- **`prepareStep`** -- Dynamic tool selection per step (see Section 5)
- **MCP client lifecycle** -- A new MCP client is created per request via `InMemoryTransport`, then closed on finish

---

## 4. Tool System via MCP (Model Context Protocol)

File: `apps/api/src/mcp/server.ts`

Midday uses the **Model Context Protocol (MCP)** as the abstraction layer for all its tools. The MCP server is instantiated in-process (no network hop) using `InMemoryTransport` from `@modelcontextprotocol/sdk`.

### MCP Server Setup

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function createMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer({
    name: "midday",
    version: MCP_SERVER_VERSION,
    // ...
  }, {
    instructions: getServerInstructions(ctx),
  });

  // Register tools by domain (16 domains)
  registerTransactionTools(server, ctx);
  registerInvoiceTools(server, ctx);
  registerCustomerTools(server, ctx);
  registerTrackerTools(server, ctx);
  registerReportTools(server, ctx);
  // ... 11 more domains
  
  return server;
}
```

### Tool Domains (16 total)

| Domain | Tool Prefix | Examples |
|--------|-------------|----------|
| Transactions | `transactions_*` | list, get, create, update, delete, search, export, sync |
| Invoices | `invoices_*` | list, create, send, remind, mark_paid, cancel |
| Invoice Products | `invoice_products_*` | list, create, update, delete |
| Invoice Recurring | `invoice_recurring_*` | list, create, pause, resume |
| Invoice Templates | `invoice_template_*` | list, update |
| Customers | `customers_*` | list, get, create, update, delete, search |
| Bank Accounts | `bank_accounts_*` | list, get, balances |
| Reports | `reports_*` | revenue, profit, burn_rate, runway, expenses, cash_flow, etc. |
| Tracker | `tracker_*` | projects CRUD, entries CRUD, timer start/stop/status |
| Categories | `categories_*` | list, create, update, delete |
| Tags | `tags_*` | list, create, update, delete |
| Inbox | `inbox_*` | list, get, match, unmatch |
| Documents | `documents_*` | list, get, delete, tag |
| Search | `search_global` | Full-text search across all data types |
| Team | `team_*` | members, info |
| Apps | MCP apps | External app registration |

### Tool Registration Pattern

Each tool registers with Zod schemas for input validation, scope-based access control, and typed annotations:

```typescript
export const registerTransactionTools: RegisterTools = (server, ctx) => {
  const hasReadScope = hasScope(ctx, "transactions.read");
  const hasWriteScope = hasScope(ctx, "transactions.write");

  if (hasReadScope) {
    server.registerTool("transactions_list", {
      title: "List Transactions",
      description: "List bank transactions with filtering...",
      inputSchema: { /* Zod schema */ },
      annotations: READ_ONLY_ANNOTATIONS,
    }, async (params) => {
      // Implementation with DB queries
    });
  }
};
```

### Tool Annotations

Three annotation types control tool behavior metadata:

```typescript
export const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false,
};
export const WRITE_ANNOTATIONS = {
  readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false,
};
export const DESTRUCTIVE_ANNOTATIONS = {
  readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false,
};
```

### MCP Context

Every tool receives an `McpContext` with scoped access:

```typescript
export interface McpContext {
  db: Database;
  teamId: string;
  userId: string;
  userEmail: string | null;
  scopes: Scope[];
  apiUrl: string;
  timezone: string | null;
  locale: string | null;
  countryCode: string | null;
  dateFormat: string | null;
  timeFormat: number | null;
}
```

---

## 5. Tool Selection with Embeddings (Toolpick)

File: `apps/api/src/chat/tools.ts`

With 108+ tools, sending all of them to the LLM in every request would be impractical. Midday uses **`toolpick`** (v0.4.0) to dynamically select the most relevant tools per conversation step using **embedding-based semantic search**.

### How it works:

1. **At startup (warm-up):** All 108 tool descriptions are embedded using `text-embedding-3-small` and cached to disk (`.toolpick-cache.json`)
2. **Per agent step:** `prepareStep` uses the conversation context to find the top 12 most relevant tools
3. **Always-active tools:** `web_search`, `search_tools`, and any Composio tools are always included regardless of embedding similarity

```typescript
const index = await createToolIndex(tools, {
  embeddingModel: openai.embeddingModel("text-embedding-3-small"),
  embeddingCache: fileCache(".toolpick-cache.json"),
  relatedTools: {
    invoices_create: ["customers_list"],
    tracker_timer_start: ["tracker_projects_list"],
    transactions_update: ["categories_list"],
    // etc.
  },
});
```

### `relatedTools` -- Co-selection hints

When the model needs `invoices_create`, it almost certainly also needs `customers_list` to resolve customer IDs. The `relatedTools` map ensures these are always selected together.

### `search_tools` meta-tool

In addition to automatic selection, the agent has a `search_tools` tool that lets the LLM explicitly search for tools by description:

```typescript
search_tools: cachedIndex.searchTool()
```

This is a fallback mechanism -- if the automatic selection misses a tool, the LLM can call `search_tools` with a query like "create recurring invoice" to discover additional tools.

---

## 6. System Prompt Engineering

File: `apps/api/src/chat/prompt.ts`

The system prompt is dynamically built per request with rich user context. It is structured into these sections:

### Prompt Structure

1. **Identity**: "You are Midday's AI assistant"
2. **User context**: Name, company, currency, locale, timezone, current time, date ranges
3. **Critical rules**: 7 hard rules (never invent data, confirm destructive actions, etc.)
4. **Capabilities**: Internal tools, web search, connected apps (Composio)
5. **Language**: Always English unless user requests otherwise
6. **Tone**: Concise, professional, no emojis, no filler
7. **Tool usage**: Parallel calls, date formatting, error retry policy
8. **Invoice workflow**: Detailed 10+ rule subsection for invoice creation safety
9. **Formatting**: Mandatory markdown tables for 3+ items, entity link syntax
10. **Recent uploads** (dynamic): Summaries of files just processed
11. **Mentioned apps** (dynamic): Composio apps the user tagged with @mentions

### Entity Link System

The prompt instructs the LLM to output clickable entity references using a custom markdown link scheme:

```
- Transactions: [Name](#txn:TRANSACTION_ID)
- Invoices: [INV-001](#inv:INVOICE_ID)
- Customers: [Customer Name](#cust:CUSTOMER_ID)
- Projects: [Project Name](#project:PROJECT_ID)
- Inbox: [filename.pdf](#inbox:INBOX_ID)
- Documents: [filename.pdf](#doc:DOCUMENT_ID)
- Navigation: [Connect a bank account](#connect:bank)
```

These are rendered as interactive buttons in the frontend (see Section 10).

---

## 7. Streaming Protocol and Transport

File: `apps/api/src/rest/routers/chat.ts`

### Server-side streaming

The API uses the Vercel AI SDK's `createUIMessageStream` / `createUIMessageStreamResponse` to produce a Server-Sent Events (SSE) stream:

```typescript
const stream = createUIMessageStream({
  execute: async ({ writer }) => {
    // 1. Write rate limit info
    writer.write({
      type: "data-rate-limit",
      id: "rate-limit",
      data: { limit: rateLimitInfo.limit, remaining: rateLimitInfo.remaining },
    });

    // 2. Generate and stream chat title (parallel)
    const titlePromise = writeChatTitle(writer, uiMessages);

    // 3. Stream the agent response
    const result = await streamMiddayAssistant({ mcpCtx, systemPrompt, modelMessages });
    writer.merge(result.toUIMessageStream({ sendSources: true }));

    await titlePromise;
  },
});

return createUIMessageStreamResponse({ stream });
```

### Custom stream events

Besides the standard AI SDK message parts, Midday injects custom data events:

| Event Type | Purpose |
|------------|---------|
| `data-rate-limit` | Sends remaining message quota to the client |
| `data-title` | Auto-generated conversation title (first message only) |

### Client-side transport

File: `apps/dashboard/src/components/chat/chat-context.tsx`

```typescript
const chatTransport = new DefaultChatTransport({
  api: `${process.env.NEXT_PUBLIC_API_URL}/chat`,
  headers: async () => ({
    Authorization: `Bearer ${await getAccessToken()}`,
    "x-user-timezone": Intl.DateTimeFormat().resolvedOptions().timeZone,
  }),
  body: () => ({
    mentionedApps: mentionedAppsRef.current.map(a => ({ slug: a.slug, name: a.name })),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    localTime: new Date().toISOString(),
  }),
});
```

---

## 8. Frontend Chat Architecture

### State Management (Two approaches)

Midday has two parallel chat state implementations:

1. **React Context** (`chat-context.tsx`) -- Used in the main chat view, wraps `useChat()` from `@ai-sdk/react`
2. **Zustand Store** (`store/chat.ts`) -- Used for global chat state (e.g., widget), wraps `new Chat()` class from `ai`

Both use the same `DefaultChatTransport` and handle the same custom events.

### Component Tree

```
ChatProvider (context)
  ChatView
    Conversation (StickToBottom scroll container)
      ConversationContent
        ChatMessages
          UserMessage (bubbles right)
          AssistantMessage
            ThinkingIndicator (shimmer text)
            Streamdown (animated markdown)
            ToolCallGroup (collapsible tool badges)
            SourcesList (web search sources)
      ConversationScrollButton
    InputBar
      ChatInput (with @mention support for connected apps)
```

### Key UI libraries used:
- **`use-stick-to-bottom`** -- Auto-scrolls to bottom during streaming, with manual scroll button
- **`framer-motion`** -- Animations for canvas panel transitions, rate limit warnings
- **`streamdown`** (v2.5.0) -- Streaming markdown renderer (see Section 9)

---

## 9. Streaming Markdown Rendering (Streamdown)

File: `apps/dashboard/src/components/chat/streamdown-config.tsx`

Midday uses the **`streamdown`** library (v2.5.0) for rendering markdown that arrives token-by-token during streaming. This is the "generative UI" component.

```tsx
<Streamdown
  isAnimating={isLastMessage}  // Only animate the last (actively streaming) message
  icons={streamdownIcons}
  controls={streamdownControls}
  className={streamdownClassName}
  components={components}        // Custom component overrides
>
  {textContent}
</Streamdown>
```

### Custom components

Every markdown element is overridden with custom styling:

```tsx
const components = {
  a: ({ href, children }) => {
    // Entity links (#txn:, #inv:, etc.) -> interactive buttons
    if (href && ENTITY_LINK_RE.test(href)) {
      return <button onClick={() => onEntityLink(href)}>{children}</button>;
    }
    // Normal links -> Next.js Link
    return <Link href={href}>{children}</Link>;
  },
  p: ...,    // Custom paragraph styling
  table: ..., // Table with copy/download controls
  th: ...,   // Styled table headers
  td: ...,   // Styled table cells
  code: ..., // Inline code styling
  pre: ...,  // Code block styling
};
```

### Entity Link Handling

When the user clicks an entity link, it opens the corresponding detail panel:

```typescript
function handleEntityLink(href: string) {
  if (href.startsWith("#txn:"))     setTransactionParams({ transactionId: href.slice(5) });
  if (href.startsWith("#inv:"))     setInvoiceParams({ invoiceId: href.slice(5) });
  if (href.startsWith("#cust:"))    setCustomerParams({ customerId: href.slice(6) });
  if (href.startsWith("#project:")) setTrackerParams({ projectId: href.slice(9) });
  if (href.startsWith("#inbox:"))   setInboxParams({ inboxId: href.slice(7) });
  if (href.startsWith("#doc:"))     setDocumentParams({ documentId: href.slice(5) });
  if (href === "#connect:bank")     setConnectParams({ step: "connect" });
  if (href.startsWith("#navigate:")) router.push(href.slice(10));
}
```

---

## 10. Tool Call UI and Generative UI Patterns

File: `apps/dashboard/src/components/chat/tool-call-group.tsx`

### Tool call states

Each tool call part goes through states: `pending` -> `running` -> `output-available` / `output-error`.

### UI patterns

1. **While running**: Shows the active tool name with a shimmer animation (`TextShimmer`)
2. **Single tool completed**: Small badge with check icon and tool name
3. **Multiple tools completed**: Collapsible group ("Used N tools") that expands to show each tool with its domain icon
4. **Hidden tools**: `search_tools` is hidden from the UI (in `HIDDEN_TOOLS` set)

### Domain-specific icons

Each tool prefix maps to a specific icon:

```typescript
const TOOL_ICON_MAP = {
  transactions: Icons.Transactions,
  invoices: Icons.Invoice,
  customers: Icons.Customers,
  bank_accounts: Icons.Accounts,
  reports: Icons.Monitoring,
  tracker: Icons.Tracker,
  web_search: Icons.Globe,
  COMPOSIO: Icons.AddLink,
  // etc.
};
```

### Tool labels

Human-readable labels are defined for every tool (140+ entries):

```typescript
const TOOL_LABELS = {
  transactions_list: "Looking up transactions",
  invoices_create: "Creating invoice",
  reports_revenue: "Calculating revenue",
  web_search: "Searching the web",
  COMPOSIO_SEARCH_TOOLS: "Looking up connected apps",
  // etc.
};
```

### Thinking Indicator

When the agent is processing (no text yet), a shimmer "Thinking..." text is shown:

```tsx
<TextShimmer className="text-xs font-normal" duration={0.75}>
  Thinking...
</TextShimmer>
```

---

## 11. Cache Invalidation after Tool Mutations

File: `apps/dashboard/src/components/chat/chat-invalidation.ts`

When the AI agent creates, updates, or deletes data via tools, the frontend needs to refresh its cached data. Midday solves this with a **tool-based invalidation map**.

### How it works:

1. A `useChatToolInvalidation` hook watches all messages
2. When a tool part reaches `output-available` state, it looks up the tool name in `TOOL_INVALIDATION_MAP`
3. If found, it invalidates the corresponding React Query / tRPC query keys

```typescript
const TOOL_INVALIDATION_MAP: Record<string, InvalidationFn> = {
  customers_create: invalidateCustomers,
  customers_update: invalidateCustomers,
  invoices_create: invalidateInvoices,
  invoices_send: invalidateInvoices,
  tracker_timer_start: invalidateTracker,
  transactions_update: invalidateTransactions,
  categories_create: invalidateCategories,
  // etc.
};
```

This ensures the dashboard UI stays in sync with changes made through the chat agent, without requiring a full page reload.

---

## 12. External Service Integration (Composio)

File: `apps/api/src/composio/client.ts`

Midday integrates external services (Gmail, Slack, Google Calendar, Notion, GitHub, Linear) through **Composio** -- a third-party tool orchestration platform.

### Architecture:

```
User @mentions "Notion" in chat
        |
        v
System prompt adds "Targeted apps" section
        |
        v
Agent calls COMPOSIO_SEARCH_TOOLS("notion create page")
        |
        v
Agent calls COMPOSIO_MULTI_EXECUTE_TOOL with matched action
        |
        v
Composio executes via OAuth-connected account
```

### Composio tools exposed to the agent:

| Tool | Purpose |
|------|---------|
| `COMPOSIO_SEARCH_TOOLS` | Search available actions for a connected app |
| `COMPOSIO_GET_TOOL_SCHEMAS` | Get input schema for an action |
| `COMPOSIO_MANAGE_CONNECTIONS` | Check app connection status |
| `COMPOSIO_MULTI_EXECUTE_TOOL` | Execute an action on a connected service |
| `COMPOSIO_REMOTE_WORKBENCH` | Background agent for complex tasks |
| `COMPOSIO_REMOTE_BASH_TOOL` | Background agent terminal access |

---

## 13. Multi-Platform Bot Runtime

File: `apps/api/src/bot/runtime.ts`

The same `streamMiddayAssistant()` function powers chat across multiple platforms:

- **Dashboard** (web) -- via the `/chat` REST endpoint
- **Slack** -- via Slack adapter
- **Telegram** -- via Telegram adapter
- **WhatsApp** -- via SendBlue adapter

Each platform has its own:
- Message format conversion (`toAiMessages()`)
- Identity resolution and team linking
- Platform-specific prompt instructions (`getPlatformInstructions("slack")`)
- Attachment handling (with allowlisted hosts for security)
- Thread state management (remembering which team a conversation belongs to)

---

## 14. Insights Package (Background AI Content)

File: `packages/insights/src/content/generator.ts`

Separate from the chat agent, Midday has a background insights system that generates periodic financial summaries using AI:

- Uses `generateText` and `generateObject` from the AI SDK
- Split-prompt architecture for quality: Title, Summary, Story, and Actions are generated separately
- Uses OpenAI models (configurable)
- Generates: expense anomalies, revenue predictions, actionable insights
- Zod v4 for structured output validation

---

## 15. Evaluation and Testing

File: `apps/api/evals/tool-selection.eval.ts`

Midday uses **`evalite`** for evaluating tool selection quality:

- Bootstraps the full 108-tool MCP surface
- Tests that `toolpick`'s `prepareStep` selects the correct tools for realistic multi-turn conversations
- Custom scorers: `expectedToolsPresent`, `noToolsMissing`, `selectionPrecision`
- Tests with fixtures covering various user intents

```bash
bun run eval       # watch mode
bun run eval:run   # single run
```

---

## 16. Key Dependencies and Versions

### Server (apps/api)

| Package | Version | Purpose |
|---------|---------|---------|
| `ai` | catalog (latest) | Vercel AI SDK core -- ToolLoopAgent, streaming, messages |
| `@ai-sdk/openai` | 3.0.48 | OpenAI provider (gpt-4.1-mini, embeddings, web search) |
| `@ai-sdk/anthropic` | ^3.0.64 | Anthropic provider (available but not primary) |
| `@ai-sdk/mcp` | ^1.0.30 | MCP client for tool bridging |
| `@modelcontextprotocol/sdk` | (transitive) | MCP server + InMemoryTransport |
| `toolpick` | 0.4.0 | Embedding-based tool selection |
| `@composio/core` | ^0.6.7 | External service integration |
| `@composio/vercel` | ^0.6.7 | Composio-Vercel AI SDK bridge |
| `@hono/mcp` | ^0.2.4 | MCP over HTTP (for external MCP clients) |
| `hono-rate-limiter` | (latest) | Chat rate limiting |

### Frontend (apps/dashboard)

| Package | Version | Purpose |
|---------|---------|---------|
| `ai` | catalog (latest) | Vercel AI SDK core -- UIMessage types, DefaultChatTransport |
| `@ai-sdk/react` | ^3.0.143 | React hooks (useChat) |
| `@ai-sdk/openai` | 3.0.48 | (Shared types) |
| `streamdown` | ^2.5.0 | Streaming markdown renderer with animation |
| `use-stick-to-bottom` | (latest) | Auto-scroll during streaming |
| `framer-motion` | (latest) | Layout animations |
| `zustand` | (latest) | Global chat store |
| `@tanstack/react-query` | (latest) | Data fetching + cache invalidation |

---

## 17. Takeaways for Relaticle

### What Midday does well that Relaticle could adopt:

1. **MCP as the tool abstraction** -- Relaticle already has MCP support (`tests/Feature/Mcp/`). The pattern of registering domain-specific tools on an MCP server and connecting it in-process via `InMemoryTransport` is clean and extensible.

2. **Embedding-based tool selection** -- With many tools, sending all to the LLM is wasteful. The `toolpick` pattern of embedding tool descriptions and selecting top-K per step is elegant. For a PHP/Laravel stack, a similar approach could use Prism's embedding support.

3. **Entity links in markdown** -- The `#entity:ID` link scheme in the system prompt, rendered as interactive buttons in the frontend, is a simple but effective "generative UI" pattern that does not require actual component streaming.

4. **Streaming markdown with `streamdown`** -- Much simpler than full React Server Components streaming. The LLM just outputs standard markdown, and the frontend handles animation and custom rendering.

5. **Cache invalidation by tool name** -- Mapping tool names to React Query invalidation functions keeps the UI in sync with AI-driven mutations without complex event systems.

6. **`smoothStream()` transform** -- Makes the streaming experience feel more natural by converting chunked tokens into character-level output.

7. **Rate limiting at the chat endpoint** -- Simple per-user rate limiting with remaining-count feedback to the UI.

### Key architectural differences:

| Aspect | Midday | Relaticle |
|--------|--------|-----------|
| Backend | TypeScript / Hono / Bun | PHP / Laravel / Filament |
| AI SDK | Vercel AI SDK (`ai`) | Prism PHP |
| LLM | OpenAI (gpt-4.1-mini) | Configurable (OpenAI, Anthropic, Ollama, etc.) |
| Frontend | Next.js + React | Livewire + Blade (Filament) |
| Tool system | MCP with @ai-sdk/mcp | MCP with custom PHP implementation |
| Streaming | SSE via AI SDK UIMessageStream | Would need Livewire streaming or SSE endpoint |

### Potential implementation path for Relaticle:

1. **Phase 1**: Add a streaming chat endpoint (Laravel route) that uses Prism to call an LLM with tools
2. **Phase 2**: Register CRM domain tools (Companies, People, Opportunities, Tasks, Notes) as callable functions
3. **Phase 3**: Add a Livewire/Alpine.js chat component that consumes the SSE stream
4. **Phase 4**: Implement entity links (`#company:ID`, `#person:ID`, etc.) that open Filament panels
5. **Phase 5**: Add tool selection optimization (embedding-based or rule-based)
6. **Phase 6**: Add cache invalidation for Filament tables/widgets when the AI modifies data

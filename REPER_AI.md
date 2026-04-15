# Reper.ai - AI-Powered CRM Platform

## Overview
Reper.ai is a full-stack AI-powered CRM SaaS application built with Next.js, featuring:

- **AI Chat Agent** - Conversational CRM powered by Cerebras (llama-3.3-70b) via Vercel AI SDK
- **Real-Time Lead Finder** - Search and filter leads with a canvas-based data grid sidebar
- **Google Workspace Integration** - Full access to Gmail, Calendar, Drive, Contacts, Sheets, Docs
- **AI Memory** - Per-user Pinecone namespaces for persistent conversation memory
- **Document Intelligence** - Upload and process documents with AI extraction
- **CRM Analytics** - Deals, contacts, companies, tasks management via AI

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| AI Engine | Cerebras llama-3.3-70b (OpenAI-compatible) |
| AI SDK | Vercel AI SDK v6 |
| Auth | NextAuth.js with Google OAuth (all Workspace scopes) |
| Database | PostgreSQL via Neon (serverless) |
| ORM | Prisma 5 |
| Vector DB | Pinecone (multi-tenant namespaces per user) |
| UI | Tailwind CSS, Radix UI, Framer Motion |
| State | Zustand |
| Components | cmdk, react-markdown, react-dropzone, papaparse |

## Repository
- **GitHub**: https://github.com/mahdi1234-hub/Reper.ai
- **Live URL**: https://reper-ai.vercel.app

## Key Features

### Chat Interface (Clarify.ai-inspired)
- Welcome screen with "How can I help?" and quick actions
- Streaming text responses with markdown rendering
- Tool call collapsible cards with step indicators
- Copy, thumbs up/down action buttons on messages
- Inline markdown tables with Show more/Show less and Export CSV
- File upload with preview modal, delete, and download
- @ Add context command palette (cmdk) for attaching CRM records

### Lead Finder Panel
- Canvas-optimized data grid in sidebar
- Filter by industry, location, company size, job title
- Email score visualization (green/yellow/red dots)
- Multi-row checkbox selection
- Export CSV and Import to CRM

### AI Agent Tools
- `query-data` - Query CRM entities
- `create-record` - Create deals, contacts, companies, tasks, leads
- `update-record` - Update existing records
- `find-leads` - Search leads (renders in sidebar)
- `create-email-draft` - Draft emails
- `ask-structured-question` - Interactive option cards
- `read-google-data` - Access Google Workspace data

### Database Schema (Prisma/PostgreSQL)
- Users, Accounts, Sessions (NextAuth)
- Conversations, Messages, Attachments
- Documents
- Leads, Companies, Contacts, Deals, Tasks

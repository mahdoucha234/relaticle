# SheetUI - Modern Spreadsheet SaaS

SheetUI is a complete, end-to-end spreadsheet SaaS application built with Next.js 14.

## Live URL
- **Production**: https://sheetui-ten.vercel.app
- **Repository**: https://github.com/mahdi1234-hub/sheetui

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Next.js 14 (App Router) |
| Spreadsheet | @glideapps/glide-data-grid (Canvas-based) |
| Formulas | HyperFormula (400+ Excel functions) |
| State | Zustand + Immer |
| UI | Tailwind CSS + Lucide React |
| Auth | NextAuth + Google OAuth |
| Database | Neon PostgreSQL (Serverless) + Prisma ORM |
| AI Chat | Cerebras LLM (Llama 3.1 8B) |
| Charts | Nivo (17+ chart types) |
| Deploy | Vercel (frontend) |

## Features

### Spreadsheet Editor
- Canvas-based grid with @glideapps/glide-data-grid for 60fps performance
- 400+ Excel-compatible formulas via HyperFormula
- Cell formatting (bold, italic, underline, colors, alignment)
- Column resizing, row/column freezing
- Zoom controls (50% to 200%)
- Undo/Redo with full history
- Copy/Cut/Paste operations
- Find and Replace dialog
- CSV download export

### Menu System (matching provided screenshots)
- **File**: New, Restart, Make a copy, Import, Share, Rename, Download as CSV, Version history, Delete, Settings, Back to Workbooks
- **Edit**: Undo, Redo, Cut, Copy, Copy as image, Find and replace
- **View**: Hide/Show gridlines, Show sidebar, AI Chat, Freeze, Comments, Zoom
- **Data**: Sort, Filter, Remove duplicates, Split text to columns, Data validation, Recalculate, Lock cells, Import file/URL/S3
- **Insert**: Chart, Pivot table, Slicer, Dropdown, Connected table
- **Help**: Documentation, Keyboard shortcuts, Product updates, Submit feedback, Diagnostics

### AI Chat
- Powered by Cerebras LLM (fastest inference available)
- Contextual awareness of spreadsheet data
- Formula generation from natural language
- Data analysis and trend identification
- Persistent chat history per workbook

### Charts (Nivo)
All chart types available:
Bar, Line, Pie, Scatter, Heatmap, Radar, Funnel, Treemap, Sunburst, Network, Stream, Bump, Calendar, Circle Packing, Swarmplot, Waffle, Sankey

### Dashboard
- Grid and list view of workbooks
- Search functionality
- Create, duplicate, delete workbooks
- Context menu with actions

### Landing Page
- Modern, responsive design
- Feature sections with animations
- AI showcase section
- Chart types grid
- Footer with "Made With Love By Louati Mahdi"

### Database Schema (8 tables)
1. users - User profiles synced from auth
2. accounts - OAuth accounts (NextAuth)
3. sessions - User sessions
4. workbooks - Workbook metadata
5. workbook_collaborators - Sharing permissions
6. workbook_versions - Version history snapshots
7. sheets - Sheet configuration
8. comments - Cell comments
9. ai_chat_history - AI conversation history
10. imports - Import tracking

## API Routes
- `GET/POST /api/workbooks` - List and create workbooks
- `GET/PATCH/DELETE /api/workbooks/[id]` - Workbook CRUD
- `POST /api/workbooks/[id]/duplicate` - Duplicate workbook
- `POST /api/sheets` - Create sheet
- `GET/POST /api/ai/chat` - AI chat
- `GET/POST /api/auth/[...nextauth]` - NextAuth endpoints

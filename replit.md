# Selva Dentro - Dashboard de Operaciones

## Overview
A sophisticated real estate sales dashboard for Selva Dentro, a luxury sustainable development in Tulum, Mexico. The dashboard combines AI-powered lead analysis, broker gamification, real-time activity tracking, and CRM integration to optimize sales operations.

## Purpose
- Centralize commercial intelligence for real estate operations
- Gamify broker performance with a points-based system
- Analyze lead intent using AI to prioritize high-value prospects
- Provide real-time visibility into team activities and sales pipeline
- Generate personalized sales scripts using OpenAI

## Current State (Database + GHL Integration Phase)
✅ **Frontend**: Beautiful, fully functional UI with Tulum luxury design theme
- Sidebar navigation (Dashboard, Leads, Brokers, Scripts, Calls, Reports)
- System health monitor (GHL, n8n, Vapi, Local DB) - **LIVE STATUS**
- Interactive leaderboard with broker rankings
- KPI cards (Points, Sales, Active Agents) with progress tracking
- AI-powered leads table with intent scoring (color-coded)
- Points breakdown donut chart (Recharts) - **BUG FIXED**
- Real-time activity feed with WebSocket support
- AI script generator modal for sales pitches
- **NEW**: GHL sync button with loading states and last sync timestamp

✅ **Backend**: Complete API layer with PostgreSQL persistence
- Dashboard stats, leaderboard, activities, and breakdown
- Leads management with AI script generation (OpenAI GPT-5)
- System health checks with real GHL connection status
- WebSocket server for real-time updates
- **NEW**: PostgreSQL database with Drizzle ORM
- **NEW**: Automatic database seeding on first run
- **NEW**: GHL MCP client with JSON-RPC 2.0 protocol (21 tools available)
- **NEW**: Bidirectional sync service (GHL ↔ Database)
- **NEW**: Sync API endpoints (/api/ghl/sync, /api/ghl/sync/status)

✅ **Integrations**:
- OpenAI via Replit AI Integrations (no API key required)
- WebSocket for real-time activity feed
- **NEW**: PostgreSQL database (persistent storage)
- **NEW**: GoHighLevel MCP client (infrastructure ready)

⚠️ **Known Limitation**:
- GHL MCP server returns Server-Sent Events (SSE) format
- SSE parser implementation required for real GHL data flow
- Infrastructure is complete and ready for SSE layer

## Tech Stack
- **Frontend**: React + TypeScript, Wouter (routing), TanStack Query, shadcn/ui, Tailwind CSS, Recharts, date-fns
- **Backend**: Express.js, WebSocket (ws), OpenAI SDK, Drizzle ORM
- **Database**: PostgreSQL (via Neon, persistent storage)
- **CRM Integration**: GoHighLevel MCP (JSON-RPC 2.0)
- **Build**: Vite + Express on same port

## Architecture
```
┌─────────────┐         ┌──────────────┐         ┌─────────────────┐
│   Client    │◄────────┤    Express   │◄────────┤   PostgreSQL    │
│   (React)   │         │   API Routes │         │  (Drizzle ORM)  │
└──────┬──────┘         └──────┬───────┘         └─────────────────┘
       │                       │
       │                       │
       ├───WebSocket───────────┤
       │    /ws (Real-time)    │
       │                       │
       │                       ├──────────────┐
       │                       │              │
       │                       ▼              ▼
       │              ┌────────────────┐  ┌────────────────┐
       │              │  OpenAI GPT-5  │  │   GHL MCP      │
       │              │ (Script Gen)   │  │  Sync Service  │
       │              └────────────────┘  └────────┬───────┘
       │                                           │
       └───────────────────────────────────────────┤
                                                   ▼
                                          ┌────────────────┐
                                          │  GoHighLevel   │
                                          │   CRM (SSE)    │
                                          └────────────────┘
```

## Key Features

### 1. Gamification System (Updated Nov 2025)
Points awarded for broker activities per official documentation:

**Interacción Remota:**
- Zoom con Broker: 1 pt (networking, baja conversión)
- Eventos Broker: 1 pt (asistencia pasiva)
- Zoom con Inmobiliarias (+3): 2 pts (presentación a aliados)
- Zoom con Cliente Final: 3 pts (alta prioridad)

**Interacción Física:**
- Física con Broker: 3 pts (relaciones B2B)
- Física con Inmobiliarias (+3): 4 pts (alto nivel)
- Física con Cliente Final: 5 pts (máximo valor no-cierre)

**Compromiso:**
- Apartado: 10 pts (reserva monetaria)

**Cierre:**
- Venta Alianza/Broker: 5 pts (compartida)
- Venta Propia: 10 pts (cierre directo)

**Lógica Estratégica:**
- Trabajo de campo > Trabajo de escritorio
- Puntos visibles en leaderboard = presión social positiva
- Configuración centralizada en `shared/points-config.ts`

### 2. AI Lead Scoring
- Intent scoring: 0-100% with color coding
  - Green (>80%): High intent
  - Yellow (50-79%): Medium intent
  - Red (<50%): Low intent
- Sentiment analysis: positive, neutral, negative
- AI-generated sales scripts personalized per lead

### 3. Real-time Updates
- WebSocket connection at `/ws`
- Live activity feed updates
- Auto-refresh on new broker activities

### 4. System Health Monitoring
- GoHighLevel (GHL) - CRM connection
- n8n - Workflow automation
- Vapi - Voice AI integration
- Local DB - In-memory storage

## Design Guidelines
**Theme**: Tulum Luxury
- **Primary**: Emerald-600 (Jungle Green) - Points, success states
- **Accent**: Amber-500 (Earth Gold) - Achievements, rankings
- **Base**: Clean white backgrounds with dark text (slate-900)
- **Typography**: Inter font family
- **Components**: shadcn/ui with consistent spacing (p-6 cards, gap-6 grids)

## API Endpoints
**Dashboard:**
- `GET /api/dashboard/stats` - KPIs (points, sales, agents)
- `GET /api/dashboard/leaderboard` - Ranked brokers
- `GET /api/dashboard/breakdown` - Points by category (presentations, apartados, ventas)
- `GET /api/dashboard/activities` - Recent activities (limit 20)

**Leads:**
- `GET /api/leads` - All leads with AI scoring and filters
  - Query params: `startDate`, `endDate`, `brokerId`, `pipelineStage`
  - Role-based: Brokers only see their assigned leads
- `GET /api/leads/:id` - Single lead details
- `GET /api/leads/:id/analysis` - AI-powered conversation analysis (Claude)
- `PATCH /api/leads/:id/notes` - Update lead notes
- `POST /api/leads/generate-script` - Generate AI sales script

**System:**
- `GET /api/system/health` - System status check (GHL, n8n, Vapi, Local DB)

**GHL Sync:**
- `GET /api/ghl/sync/status` - Get sync status (isSyncing, lastSyncTime, isConnected)
- `POST /api/ghl/sync` - Trigger manual GHL sync

**Brokers (NEW):**
- `GET /api/brokers` - List all brokers
- `GET /api/brokers/:id/stats` - Detailed broker statistics with points breakdown
- `GET /api/brokers/:id/ai-suggestions` - AI-powered improvement suggestions

**AI (NEW):**
- `POST /api/ai/query` - Natural language queries processed by Claude

**Validation (NEW):**
- `GET /api/validation/reconcile` - Compare local DB vs GHL, detect discrepancies

## Seed Data
**Brokers** (5) - Updated with GHL IDs:
- Jaqueline Selvadentro (crodriguez@selvadentrotulum.com) - GHL: vWerQ2MELDsCSFFKxkJQ
- Mafer Cienfuegos (mcienfuegos@selvadentrotulum.com) - GHL: jVFCuWoAZEFJ7x85sJTz
- Mariano Molina (mmolina@selvadentrotulum.com) - GHL: NbVUWwCOFUA5phlcZpGm
- Pablo Saracho (psaracho@selvadentrotulum.com) - GHL: JWkZYNaQyKuRfPEnBeiC
- Raquel Sánchez (legacy, no GHL ID)

**Leads** (7):
- Carlos Rodríguez (Facebook, 92% intent, $350k budget)
- Ana Martínez (Google, 85% intent, $420k budget)
- Roberto Silva (Website, 78% intent, $280k budget)
- Laura Gómez (Referral, 65% intent, $500k budget)
- Diego Pérez (Facebook, 58% intent, $310k budget)
- Sofia Hernández (Google, 45% intent, $390k budget)
- Miguel Ángel Torres (Website, 32% intent, $270k budget)

## Development Commands
- `npm run dev` - Start development server (Vite + Express)
- Workflow: "Start application" (auto-configured)

## Recent Changes (November 25, 2025 - Latest Update)

### Database Migration ✅
- Migrated from in-memory storage to PostgreSQL with Drizzle ORM
- Created tables: brokers, leads, activities, **ai_cache**
- Implemented DatabaseStorage class with full CRUD operations
- Auto-seeding on first run (5 brokers, 7 leads, ~40 activities)
- **BUG FIX**: Aligned activity types to snake_case format (presentacion_virtual, apartado, venta_propia, etc.) - breakdown chart now working correctly

### GoHighLevel Integration ✅
- **Infrastructure Complete**: Comprehensive GHL MCP client with JSON-RPC 2.0 protocol
- **21 Tools Available**: Contacts, opportunities, conversations, calendar, payments, workflows, etc.
- **Sync Service**: Bidirectional mapping ready (Contacts→Leads, Opportunities→Sales, Calendar→Activities)
- **Dashboard UI**: Sync button with loading states, last sync timestamp, live GHL status badge
- **System Health**: Real-time connection monitoring with query invalidation
- **SSE Parser WORKING**: Successfully parsing 3-level nested SSE responses from GHL MCP (20 contacts, 20 opportunities syncing)
- **CRITICAL FIX (Nov 25, 2025)**: Broker assignment mapping corrected
  - Added `ghlContactId` field to leads table for GHL contact mapping
  - Activities now assigned to correct broker via lead's `assignedTo` field
  - No more random broker assignment; activities only created for leads with assigned brokers
  - Duplicate detection per `activityType` allows opportunity stage transitions (e.g., presentación→apartado→venta)
  - Local lead UUID used for activity linking instead of GHL contact ID

### AI Orchestration System ✅ **NEW**
- **Claude Integration**: Anthropic Claude Sonnet 4 via Replit AI Integrations (no API key required)
- **Tool Registry**: Complete mapping of all 21 GHL MCP tools with descriptions and examples
- **AI Orchestrator**: `/api/ai/query` endpoint processes natural language queries in Spanish
- **Intelligent Tool Selection**: Claude analyzes queries and decides which MCP tools to call
- **Semantic Cache**: PostgreSQL-backed cache with smart invalidation
  - Stores: queryHash, toolsCalled (JSONB), rawData (JSONB), aiSummary, relatedEntityIds
  - Cache types: script, analytics, report, general
  - TTL: 24 hours with LRU-style access tracking
  - Invalidation: Automatic on GHL sync (invalidates all or specific entity IDs)
- **Pattern Analysis**: Extracts contact/opportunity IDs from tool results for targeted cache invalidation
- **Cross-Module Reuse**: Cached AI insights available for scripts, reports, and dashboard analytics

### Testing ✅
- End-to-end tests passing for all dashboard components
- KPI cards showing accurate data (151 points, 7 sales, 5 agents)
- Breakdown chart verified (presentations:2, apartados:2, ventas:working)
- Sync button functional with proper loading states and toast notifications
- SystemHealth widget refreshes correctly after sync attempts
- GHL sync successfully invalidates AI cache

### Lead Cards System ✅ **NEW (Nov 25, 2025)**
- **Extended Schema**: Added pipelineStage, interests (JSONB), notes, nextAction fields, aiKeyPoints, conversationSummary
- **LeadCard Component**: 
  - AI intent score with color coding (green >70%, yellow 40-70%, red <40%)
  - Communication channel buttons (WhatsApp, Call, Email, Calendar)
  - Source and status badges
  - Quick action buttons disabled when data unavailable
- **LeadDetailModal Component**:
  - Lead information panel with editable notes
  - AI Analysis section with sentiment, intent score, key points
  - Graceful error handling when AI not available
  - Quick actions (WhatsApp deeplink, tel:, mailto:)
- **Leads Page Redesigned**:
  - Filter bar with date range picker, broker dropdown, pipeline stage dropdown
  - Stats cards (Total Leads, Calificados, Alta Intención)
  - Responsive grid layout with toggle to list view
  - Role-based filtering (brokers see only their leads)
- **API Endpoints**:
  - GET /api/leads with filter support
  - GET /api/leads/:id/analysis for Claude-powered conversation analysis
  - PATCH /api/leads/:id/notes for notes updates

## Next Phase (Immediate Priority)
1. **Frontend AI Chat Interface** - Query box in dashboard for natural language questions
2. **Enhanced Script Generation** - Use Claude + GHL context (conversations, tasks, opportunities) for personalized scripts
3. Full Vapi AI browser-based softphone
4. n8n workflow visualization
5. Financial reports module with AI-powered insights
6. Advanced analytics and projections
7. Broker profile management with daily plans

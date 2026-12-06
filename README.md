# Quicky Chat

Open-source WhatsApp CRM and AI automation platform — lead management, shared team inbox, visual flow builder, multi-session management, broadcasts, webhooks, and real-time analytics.



---

## Feature Status

| Symbol | Meaning |
|--------|---------|
| ✅ | Fully working |
| 🟡 | Partial — works but has known gaps |
| ❌ | Not yet implemented |
| 🗺️ | Planned for a future release |
| 🏢 | Requires WhatsApp Business API |

### Core Automation & Visual Flow Builder

| Feature | Status | Notes |
|---------|--------|-------|
| Visual Flow Builder | ✅ | Interactive drag-and-drop canvas powered by React Flow with 10+ node types |
| Webhook Trigger Node | ✅ | Keyword filter and secret validation UI |
| Send Message Node | ✅ | 14 types: text, image, video, audio, gif, document, location, contacts, sticker, poll, buttons, list, URL buttons, native flow |
| WhatsApp Poll Node | ✅ | Native WhatsApp interactive polls with custom choices and single/multi-selection |
| AI Chat Node | ✅ | Multi-turn contextual memory, multi-provider, direct Agent profile linking |
| Code Execution Node | ✅ | Safe JavaScript code sandbox for custom transformations and calculations |
| Condition Node | ✅ | Dual TRUE/FALSE branching with equality, contains, and inequality operators |
| Delay Node | ✅ | Configurable step delays |
| Set Variable / Text Formatter | ✅ | `{{variable.path}}` template syntax |
| HTTP Request Node | ✅ | REST API integration (GET/POST/PUT/PATCH/DELETE) with `continueOnError` handling |
| AI Flow Generator | ✅ | ✨ Natural language prompt-to-flow generator (`POST /api/flows/generate`) |
| Pre-built Flow Templates | ✅ | Production-ready workflow templates library |
| Flow Import / Export | ✅ | JSON flow export and 1-click import |
| Flow Duplicate / Clone | ✅ | 1-click duplicate workflow with draft status |
| Flow Delete | ✅ | Safe flow deletion with confirmation |

### CRM & Access Management

| Feature | Status | Notes |
|---------|--------|-------|
| Lead records and pipeline | ✅ | Search, section-level visibility, ownership, stages, and activity history |
| Multiple user accounts | ✅ | Admin-created accounts with hashed passwords and role-based access |
| Company sections | ✅ | Company admin manages sections and assigns users |
| Existing automation tools | ✅ | WhatsApp sessions, flows, broadcasts, and system configuration remain admin-managed |
| WhatsApp lead history | ✅ | Incoming messages and messages sent through the messaging API link to leads by normalized phone number |
| Section-based WhatsApp | ✅ | Admin assigns connected sessions to sections; members can send from a lead record |

### WhatsApp Sessions & Connectivity

| Feature | Status | Notes |
|---------|--------|-------|
| QR Code Login | ✅ | Dynamic real-time QR generation with 25s visual refresh countdown |
| Pairing Code Login | ✅ | Phone number login without camera — 8-digit pairing code generation |
| Multi-session Support | ✅ | Unlimited simultaneous WhatsApp accounts |
| Session Rename | ✅ | Inline edit & rename session modal |
| Auto-reconnect with Backoff | ✅ | 5 exponential retry attempts with graceful recovery |

### Broadcasts & Campaigns

| Feature | Status | Notes |
|---------|--------|-------|
| Create & Run Broadcast | ✅ | Non-blocking async queue with live progress bar |
| Cancel Running Broadcast | ✅ | Immediate cancellation support (`POST /api/modules/broadcasts/:id/cancel`) |
| Edit Draft Broadcast | ✅ | Update campaign parameters (`PUT /api/modules/broadcasts/:id`) |
| CSV Contact Import | ✅ | 1-click CSV contact list import with auto-validation |
| Broadcast Message Types | ✅ | Text, image, video, document, buttons, list |

### AI Providers & Agents

| Feature | Status | Notes |
|---------|--------|-------|
| OpenAI Integration | ✅ | GPT-4o, GPT-4 Turbo |
| Google Gemini Integration | ✅ | Gemini 2.0 Flash / Pro |
| Anthropic Claude Integration | ✅ | Claude 3.5 Sonnet / Haiku |
| DeepSeek Integration | ✅ | DeepSeek V3 / R1 |
| Groq Integration | ✅ | Ultra-fast Llama 3.3 70B |
| Ollama (Local LLM) | ✅ | Local offline models |
| Reusable Agent Profiles | ✅ | Linked directly into Flow Builder AI Chat nodes |

### Messaging & Conversations

| Feature | Status | Notes |
|---------|--------|-------|
| Real-time Inbox Push | ✅ | Live Socket.IO incoming message & conversation stream |
| Voice Note Recording | ✅ | Microphone recording via MediaRecorder API and instant audio send |
| Delivery Status Ticks | ✅ | Sent and delivered indicators |
| Send All Message Types via API | ✅ | 14 types |
| In-memory Message Search | ✅ | Indexed fast text lookup |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js 22, Express, Prisma, SQLite (local development) |
| WhatsApp Engine | `@innovatorssoft/baileys` |
| Frontend | React 19, Vite 8, Tailwind CSS, React Flow (`@xyflow/react`), Recharts |
| Auth | Custom HMAC-SHA256 JWT |
| Real-time | Socket.IO |
| Deployment | Docker, PM2, Railway, Render, Replit |

---

## Quick Start

**1. Install dependencies**

```bash
npm run install:all
```

**2. Configure environment**

```bash
Copy backend/.env.example to backend/.env
```

Edit `backend/.env` with a unique initial admin password (at least 12 characters) and a random authentication secret. SQLite is used for local development:

```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=replace-with-a-unique-password-of-at-least-12-characters
AUTH_SECRET=replace-with-a-long-random-secret
DATABASE_URL=file:./dev.db
```

The first startup creates the default company, a `General` section, and the initial administrator. The administrator can then add other sections and users from **Users & sections**. Choose a section in the header to work with its leads. `ADMIN_PASSWORD` is only used to bootstrap an empty database.

The CRM supports three roles: **Admin** manages users, sections, and environment settings; **Manager** can access the rest of the platform across sections; **Sales** gets a leads dashboard, shared leads within assigned sections, and conversations, messages, and broadcasts for the selected section. The Conversations inbox lists CRM contacts by name, includes leads with no message history, and lets users start a chat from a lead. Legacy `VIEWER` accounts are converted to `SALES` on startup.

**3. Apply database migrations**

```bash
npm run db:push
```

**4. Start development servers**

```bash
npm run dev
```

Existing WhatsApp automation and webhook routes remain available to administrators. Assign a connected session to a section from **WhatsApp Sessions**; authorized section members can then view matched WhatsApp history and send messages from a lead record. Regular users access leads only within their assigned sections. Keep a backup before applying schema changes. SQLite is intended for local development; use a durable database service before production deployment.


---

## License

MIT — see [LICENSE](LICENSE).

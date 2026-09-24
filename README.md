# SyncShare

Secure, password-protected real-time collaboration space for developers:
create a workspace via a unique link, edit code live in multiple languages
(CRDT-synced with Yjs), chat, and drop files instantly.

## Stack

- **Node.js + Express** — REST API
- **MongoDB + Mongoose** — workspaces, chat history, file metadata, code snapshots
- **Socket.io** — real-time transport (rooms = workspaces)
- **Yjs** — CRDT for conflict-free live code editing
- **Multer** — file uploads (local disk by default)
- **JWT** — short-lived workspace session tokens
- **bcryptjs** — workspace password hashing

## Setup

```bash
cp .env.example .env
# edit .env — set MONGO_URI, JWT_SECRET, CLIENT_ORIGIN

npm install
npm run dev      # nodemon, or `npm start` for plain node
```

Requires a running MongoDB instance (local, Docker, or Atlas).

```bash
# quick local Mongo via Docker
docker run -d -p 27017:27017 --name syncshare-mongo mongo:7
```

Open `http://localhost:4000` — a bare-bones test client is served from
`public/index.html` so you can create a workspace, join it from two browser
tabs, and see live code sync + chat working before you build a real frontend.

## API

| Method | Route | Description |
|---|---|---|
| POST | `/api/workspaces` | Create a workspace. Body: `{ name?, password, languages? }`. Returns `slug`, `link`, `token`. |
| GET | `/api/workspaces/:slug` | Public metadata (no auth). |
| POST | `/api/workspaces/:slug/join` | Body: `{ password }`. Returns a session `token`. |
| POST | `/api/workspaces/:slug/files` | Multipart upload, field `file`. Requires `Authorization: Bearer <token>`. |
| GET | `/api/workspaces/:slug/files` | List files. Requires auth. |
| GET | `/api/workspaces/:slug/files/:fileId/download` | Download a file. Requires auth. |
| GET | `/api/workspaces/:slug/messages` | Chat history. Requires auth. |

## Socket.io events

Connect with `auth: { token, username }` (token from `/join`).

**Client → Server**
- `code:sync-request { language, stateVector }` — request current doc state
- `code:update { language, update }` — send a Yjs update (base64)
- `cursor:update { ... }` — broadcast cursor/selection position
- `chat:message { text }` — send a chat message
- `typing (bool)` — typing indicator

**Server → Client**
- `code:sync-response { language, update }`
- `code:update { language, update }` — relayed from other clients
- `presence:update [{ username }, ...]`
- `chat:message { username, text, createdAt }`
- `cursor:update { socketId, username, ... }`
- `typing { socketId, username, isTyping }`

## Data model (MongoDB)

- **workspaces** — slug (unique link), password hash, languages, timestamps
- **messages** — chat history, indexed by workspaceId
- **fileassets** — file metadata (blobs live on disk under `uploads/<slug>/`)
- **codesnapshots** — periodic Yjs state + plain-text content per workspace/language, for recovery on server restart

## Scaling notes

- Live keystrokes never hit MongoDB directly — they flow through Yjs
  in-memory docs, broadcast over Socket.io, and are debounce-saved to
  `codesnapshots` every 2s.
- Running more than one Node instance? Uncomment the Redis adapter block in
  `src/server.js` and add `@socket.io/redis-adapter` + `redis` as
  dependencies — required so Socket.io broadcasts reach clients connected to
  a different instance.
- File storage defaults to local disk (`uploads/`). Swap `multer.diskStorage`
  for `multer-s3` or similar when you need object storage.

## Project structure

```
src/
  config/db.js           MongoDB connection
  models/                Mongoose schemas
  controllers/            Route handlers
  routes/                 Express routers
  middleware/auth.js      JWT issue/verify
  sockets/                Socket.io + Yjs real-time logic
  server.js               Entrypoint
public/index.html          Minimal test client
uploads/                    Uploaded files (gitignored in practice)
```

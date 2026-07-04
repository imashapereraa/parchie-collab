# parchie-collab

WebSocket collaboration server for Parchie. Clients connect with a Yjs provider and this server handles the sync — broadcasting updates between clients, loading saved state when a document room opens, and persisting the final state back to Postgres when everyone disconnects.

The other two services are [parchie-backend](https://github.com/imashapereraa/parchie-backend) (REST API) and [parchie-frontend](https://github.com/imashapereraa/parchie-collab) (browser client).

## Architecture

```
Browser (Yjs + @hocuspocus/provider)
  |
  |-- WebSocket (AUTH frame first) -----> parchie-collab
                                              |
                                              |-- authenticate() -> parchie-backend
                                              |      verifies bearer token or
                                              |      session password, returns
                                              |      { sessionId, isLocked }
                                              |
                                              |-- onLoadDocument()
                                              |      reads session_states from Postgres
                                              |      applies saved Y.Doc state
                                              |
                                              |-- broadcasts updates to all
                                              |   connected clients in the room
                                              |
                                              `-- onStoreDocument()
                                                     serialises the Y.Doc and writes
                                                     it back to session_states
```

Sessions can be password-protected. The collab server checks `isLocked` before handling any message — if the session is locked, it throws and the connection drops without letting the client write.

Authentication happens in `onAuthenticate`, which runs before any Yjs sync frames are exchanged. The returned context object (with `sessionId` and `isLocked`) is attached to the connection and available in every subsequent hook.

## Stack

- Node.js + TypeScript
- [@hocuspocus/server](https://tiptap.dev/docs/hocuspocus/introduction) for the WebSocket/Yjs layer
- [yjs](https://yjs.dev) for the document CRDT
- [pg](https://node-postgres.com) for direct Postgres access
- [bcryptjs](https://github.com/dcodeIO/bcrypt.js) for session password verification

## Database

The collab server reads and writes one table:

```
session_states
  session_id      UUID PK  FK -> sessions
  encrypted_state BYTEA    serialised Y.Doc (Y.encodeStateAsUpdate output)
  updated_at      TIMESTAMPTZ
```

It does not own this table — the schema is managed by parchie-backend's Flyway migrations.

## Running locally

```bash
npm install
npm run dev
```

Required environment variables:

```
DATABASE_URL=postgresql://parchie:parchie@localhost:5432/parchie
PORT=1234                  # optional, defaults to 1234
BACKEND_URL=http://localhost:8080   # used by the auth module to verify tokens
```

## Project structure

```
src/
  server.ts       entry point, Hocuspocus configuration and lifecycle hooks
  auth.ts         token/password verification, calls parchie-backend
  persistence.ts  load/store Y.Doc state from Postgres
  db.ts           pg pool setup and shutdown
```

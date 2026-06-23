# parchie-collab

Hocuspocus collaboration server for Parchie. Handles real-time Yjs sync over WebSocket and persists Y.Doc state to Postgres.

Sibling services: `parchie-backend` (REST API), `parchie-frontend` (editor UI).

## Run

    npm install
    npm run dev

Requires `DATABASE_URL` pointing at the Parchie Postgres instance.

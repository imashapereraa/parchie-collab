import * as Y from 'yjs';
import { pool } from './db.js';

export async function loadDocument(sessionId: string): Promise<Uint8Array | null> {
  const { rows } = await pool.query(
    'SELECT encrypted_state FROM session_states WHERE session_id = $1',
    [sessionId],
  );
  if (rows.length === 0) return null;
  const blob = rows[0].encrypted_state;
  if (!blob) return null;
  return new Uint8Array(blob);
}

export async function applyLoadedState(doc: Y.Doc, blob: Uint8Array): Promise<void> {
  try {
    Y.applyUpdate(doc, blob);
  } catch (err) {
    // Legacy encrypted blobs from the previous architecture will not decode.
    // Treat as empty document; next save overwrites the column.
    console.warn('Failed to apply persisted state, starting fresh:', (err as Error).message);
  }
}

export async function storeDocument(sessionId: string, doc: Y.Doc): Promise<void> {
  const update = Y.encodeStateAsUpdate(doc);
  await pool.query(
    `INSERT INTO session_states (session_id, encrypted_state, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (session_id) DO UPDATE
       SET encrypted_state = EXCLUDED.encrypted_state,
           updated_at = now()`,
    [sessionId, Buffer.from(update)],
  );
  await pool.query(
    'UPDATE sessions SET last_active_at = now() WHERE id = $1',
    [sessionId],
  );
}

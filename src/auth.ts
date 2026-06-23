import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SessionRow {
  id: string;
  isExpired: boolean;
  isLocked: boolean;
  passwordHash: string | null;
}

export async function resolveSession(id: string): Promise<SessionRow | null> {
  if (!UUID_RE.test(id)) return null;

  const { rows } = await pool.query(
    `SELECT id, is_locked, password_hash,
            (last_active_at + ttl_days * interval '1 day' < now()) AS is_expired
     FROM sessions WHERE id = $1`,
    [id],
  );
  if (rows.length === 0) return null;

  const r = rows[0];
  return {
    id: r.id,
    isExpired: r.is_expired,
    isLocked: r.is_locked,
    passwordHash: r.password_hash,
  };
}

export async function authenticate(
  documentName: string,
  token: string | undefined,
): Promise<{ sessionId: string; isLocked: boolean }> {
  const session = await resolveSession(documentName);
  if (!session) {
    throw new Error(`Session not found: ${documentName}`);
  }
  if (session.isExpired) {
    throw new Error(`Session expired: ${documentName}`);
  }
  if (session.passwordHash) {
    if (!token) {
      throw new Error(`Password required for session: ${documentName}`);
    }
    const ok = await bcrypt.compare(token, session.passwordHash);
    if (!ok) {
      throw new Error(`Invalid password for session: ${documentName}`);
    }
  }
  return { sessionId: session.id, isLocked: session.isLocked };
}

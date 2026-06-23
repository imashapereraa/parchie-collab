import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SessionRow {
  id: string;
  expiresAt: Date;
  isLocked: boolean;
  passwordHash: string | null;
}

export async function resolveSession(idOrSlug: string): Promise<SessionRow | null> {
  const isUuid = UUID_RE.test(idOrSlug);
  const sql = isUuid
    ? 'SELECT id, expires_at, is_locked, password_hash FROM sessions WHERE id = $1'
    : 'SELECT id, expires_at, is_locked, password_hash FROM sessions WHERE slug = $1';

  const { rows } = await pool.query(sql, [idOrSlug]);
  if (rows.length === 0) return null;

  const r = rows[0];
  return {
    id: r.id,
    expiresAt: r.expires_at,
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
  if (session.expiresAt.getTime() < Date.now()) {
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

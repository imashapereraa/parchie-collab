import pg from 'pg';

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL
  ?? 'postgres://parchie:parchie@localhost:5433/parchie';

export const pool = new Pool({ connectionString });

export async function shutdown(): Promise<void> {
  await pool.end();
}

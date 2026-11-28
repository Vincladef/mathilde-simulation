import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false });
  if (!process.env.DATABASE_URL) return res.status(503).json({ ok: false, database: 'not_configured' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`SELECT 1 AS connected`;
    return res.status(200).json({ ok: rows[0]?.connected === 1, database: 'connected' });
  } catch (error) {
    console.error('Database health check failed:', error?.name ?? 'UnknownError');
    return res.status(503).json({ ok: false, database: 'unavailable' });
  }
}

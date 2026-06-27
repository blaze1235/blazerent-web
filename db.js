const { Pool } = require('pg');

// Creates a PostgreSQL connection pool from the DATABASE_URL environment
// variable. Accepts the SQLAlchemy-style URL the bot uses
// (postgresql+asyncpg://…) and normalises it to a libpq URL that
// node-postgres understands. Credentials are never hardcoded here.
function createPool() {
  const RAW = process.env.DATABASE_URL;

  if (!RAW) {
    console.error(
      '[config] DATABASE_URL is not set — set it to your Postgres URL, ' +
      'e.g. postgresql://USER:PASS@db:5432/steamrent'
    );
    process.exit(1);
  }

  const connectionString = RAW
    .replace(/^postgresql\+asyncpg:/, 'postgresql:')
    .replace(/^postgres\+asyncpg:/, 'postgres:')
    .replace(/^postgresql\+psycopg2?:/, 'postgresql:');

  // Internal Docker networks need no SSL; public hosts do — opt in via
  // DATABASE_SSL=true or an sslmode=require in the URL.
  const useSsl =
    process.env.DATABASE_SSL === 'true' || /sslmode=require/.test(RAW);

  const pool = new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    max: 5,
  });

  pool.on('error', (e) => console.error('[pg pool]', e.message));
  return pool;
}

module.exports = { createPool };

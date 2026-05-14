const { Pool } = require("pg");

let pool = null;

function toPgQuery(sql, binds) {
  if (!binds || Array.isArray(binds)) {
    return { text: sql, values: binds || [] };
  }

  const values = [];
  const keyIndex = new Map();
  const text = sql.replace(/:(\w+)/g, (_, key) => {
    if (!Object.prototype.hasOwnProperty.call(binds, key)) {
      throw new Error(`Missing bind parameter: ${key}`);
    }
    if (!keyIndex.has(key)) {
      values.push(binds[key]);
      keyIndex.set(key, values.length);
    }
    return `$${keyIndex.get(key)}`;
  });

  return { text, values };
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const normalized = {};
    Object.keys(row).forEach((key) => {
      normalized[key.toUpperCase()] = row[key];
    });
    return normalized;
  });
}

async function initPool() {
  if (!process.env.DATABASE_URL) {
    console.warn(
      "[DB] DATABASE_URL not configured — running without PostgreSQL",
    );
    return;
  }

  const sslEnabled =
    String(process.env.DB_SSL || "true").toLowerCase() === "true";

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX || 20),
    idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS || 30000),
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  });

  await pool.query("SELECT 1");
}

async function query(sql, binds = [], _opts = {}) {
  if (!pool) throw new Error("PostgreSQL pool not initialized");
  const { text, values } = toPgQuery(sql, binds);
  const result = await pool.query(text, values);

  return {
    ...result,
    rows: normalizeRows(result.rows || []),
    rowsAffected: result.rowCount || 0,
  };
}

async function isConnected() {
  try {
    if (!pool) return false;
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { initPool, query, isConnected, closePool };

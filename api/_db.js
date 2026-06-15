// JUBCHATHUB D1 Database Client
// Set these in Vercel → Settings → Environment Variables

const API_TOKEN  = process.env.JCH_D1_TOKEN  || '';
const ACCOUNT_ID = process.env.JCH_D1_ACCT   || '';
const DB_NAME    = process.env.JCH_D1_DBNAME || 'jubchathub';
const CF_API     = 'https://api.cloudflare.com/client/v4';

let _databaseId = null;
let _initDone = false;

function safeSignal(ms) {
  try { return AbortSignal.timeout(ms); } catch { return undefined; }
}

async function cfReq(method, path, body) {
  const opts = {
    method,
    headers: {
      'Authorization': `Bearer ${API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    signal: safeSignal(10000),
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${CF_API}${path}`, opts);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { success: false, errors: [{ message: text.slice(0, 300) }] }; }

  if (!data.success) {
    const errors = (data.errors || []).map(e => e.message).join('; ');
    throw new Error(errors || `HTTP ${res.status}`);
  }
  return data.result;
}

async function boot() {
  if (!API_TOKEN || !ACCOUNT_ID) {
    throw new Error('Missing JCH_D1_TOKEN / JCH_D1_ACCT env vars');
  }

  console.log('[D1] Finding/creating database...');
  const databases = await cfReq('GET', `/accounts/${ACCOUNT_ID}/d1/database`);
  let db = databases.find(d => d.name === DB_NAME);

  if (db) {
    console.log(`[D1] Found database: ${db.uuid}`);
  } else {
    console.log(`[D1] Creating database "${DB_NAME}"...`);
    db = await cfReq('POST', `/accounts/${ACCOUNT_ID}/d1/database`, { name: DB_NAME });
    console.log(`[D1] Created: ${db.uuid}`);
  }

  _databaseId = db.uuid;

  console.log('[D1] Ensuring tables...');
  const tablesSQL = [
    'CREATE TABLE IF NOT EXISTS rooms (room_key TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS participants (id INTEGER PRIMARY KEY AUTOINCREMENT, room_key TEXT NOT NULL, nickname TEXT NOT NULL, joined_at INTEGER NOT NULL, FOREIGN KEY (room_key) REFERENCES rooms(room_key) ON DELETE CASCADE)',
    'CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, room_key TEXT NOT NULL, nickname TEXT NOT NULL, text TEXT NOT NULL, timestamp INTEGER NOT NULL, FOREIGN KEY (room_key) REFERENCES rooms(room_key) ON DELETE CASCADE)',
    'CREATE INDEX IF NOT EXISTS idx_messages_room_key ON messages(room_key)',
    'CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)',
    'CREATE INDEX IF NOT EXISTS idx_participants_room_key ON participants(room_key)',
  ];

  for (const sql of tablesSQL) {
    await cfReq('POST', `/accounts/${ACCOUNT_ID}/d1/database/${_databaseId}/query`, { sql, params: [] });
  }
  console.log('[D1] All tables ready');
}

export async function d1Query(sql, params = []) {
  if (!_initDone) {
    await boot();
    _initDone = true;
  }

  const result = await cfReq('POST', `/accounts/${ACCOUNT_ID}/d1/database/${_databaseId}/query`, { sql, params });
  const stmt = Array.isArray(result) ? result[0] : result;
  if (!stmt || !stmt.success) {
    throw new Error('D1 query failed');
  }
  return { results: stmt.results || [], meta: stmt.meta || {} };
}

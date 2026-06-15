// JUBCHATHUB — Discover account + create D1 database
// Usage: JCH_D1_TOKEN=your_token node scripts/discover.mjs YOUR_ACCOUNT_ID

const TOKEN = process.env.JCH_D1_TOKEN || '';
const ACCT  = process.argv[2] || '';
const DB_NAME = 'jubchathub';
const CF_API = 'https://api.cloudflare.com/client/v4';

if (!TOKEN) {
  console.error('❌ Set JCH_D1_TOKEN env var');
  console.error('   JCH_D1_TOKEN=your_token node scripts/discover.mjs YOUR_ACCOUNT_ID');
  process.exit(1);
}

if (!ACCT) {
  console.error('❌ Provide account ID as argument');
  console.error('   node scripts/discover.mjs YOUR_ACCOUNT_ID');
  console.error('');
  console.error('   Find it at https://dash.cloudflare.com → domain → Overview → Account ID');
  process.exit(1);
}

async function cfReq(method, path, body) {
  const opts = {
    method,
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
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

async function main() {
  console.log(`🔍 JUBCHATHUB — Account: ${ACCT}\n`);

  // Find or create DB
  const databases = await cfReq('GET', `/accounts/${ACCT}/d1/database`);
  let db = databases.find(d => d.name === DB_NAME);

  if (db) {
    console.log(`Database: ✅ Found — ${db.uuid}\n`);
  } else {
    console.log('Database: Creating "jubchathub"...');
    db = await cfReq('POST', `/accounts/${ACCT}/d1/database`, { name: DB_NAME });
    console.log(`✅ Created — ${db.uuid}\n`);
  }

  // Create tables
  console.log('Creating tables...');
  const tablesSQL = [
    'CREATE TABLE IF NOT EXISTS rooms (room_key TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS participants (id INTEGER PRIMARY KEY AUTOINCREMENT, room_key TEXT NOT NULL, nickname TEXT NOT NULL, joined_at INTEGER NOT NULL, FOREIGN KEY (room_key) REFERENCES rooms(room_key) ON DELETE CASCADE)',
    'CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, room_key TEXT NOT NULL, nickname TEXT NOT NULL, text TEXT NOT NULL, timestamp INTEGER NOT NULL, FOREIGN KEY (room_key) REFERENCES rooms(room_key) ON DELETE CASCADE)',
    'CREATE INDEX IF NOT EXISTS idx_messages_room_key ON messages(room_key)',
    'CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)',
    'CREATE INDEX IF NOT EXISTS idx_participants_room_key ON participants(room_key)',
  ];

  for (const sql of tablesSQL) {
    await cfReq('POST', `/accounts/${ACCT}/d1/database/${db.uuid}/query`, { sql, params: [] });
  }
  console.log('✅ Tables ready\n');

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Add these to Vercel → Settings → Environment Variables:');
  console.log('');
  console.log(`JCH_D1_TOKEN = ${TOKEN}`);
  console.log(`JCH_D1_ACCT  = ${ACCT}`);
  console.log(`JCH_D1_DBNAME = jubchathub`);
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

main().catch(err => {
  console.error('❌', err.message);
  process.exit(1);
});

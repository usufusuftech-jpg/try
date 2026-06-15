// JUBCHATHUB Core Utilities (stateless — no Map storage, no persistence)
// All data persistence moved to Cloudflare D1 via _db.js

// Admin credentials
export const ADMIN_USERNAME = 'Admin';
export const ADMIN_PASSWORD = '57585857';

// Rate limiting store: IP -> { count, resetTime }
// This stays in-memory as it's ephemeral and not critical data
const rateLimits = new Map();

// Rate limiter: 30 requests per minute per IP
export function checkRateLimit(ip) {
  const now = Date.now();
  const LIMIT = 30;
  const WINDOW = 60 * 1000;

  if (!rateLimits.has(ip)) {
    rateLimits.set(ip, { count: 1, resetTime: now + WINDOW });
    return true;
  }

  const record = rateLimits.get(ip);
  if (now > record.resetTime) {
    record.count = 1;
    record.resetTime = now + WINDOW;
    return true;
  }

  if (record.count >= LIMIT) {
    return false;
  }

  record.count++;
  return true;
}

// Sanitize string input (trim + length limit only; React handles XSS at render)
export function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.trim().slice(0, 1000);
}

// Generate room key: XXXX-XXXX-XXXX
export function generateRoomKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const segment = () => {
    let s = '';
    for (let i = 0; i < 4; i++) {
      s += chars[Math.floor(Math.random() * chars.length)];
    }
    return s;
  };
  return `${segment()}-${segment()}-${segment()}`;
}

// JSON response helper
export function json(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

// Parse JSON body helper
export async function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({});
      }
    });
  });
}

// Get client IP
export function getClientIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

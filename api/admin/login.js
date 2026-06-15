import {
  ADMIN_USERNAME,
  ADMIN_PASSWORD,
  json,
  parseBody,
  getClientIP,
  checkRateLimit,
} from '../_memory.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'POST') {
    return json(res, { error: 'Method not allowed' }, 405);
  }

  const ip = getClientIP(req);
  if (!checkRateLimit(ip)) {
    return json(res, { error: 'Too many requests. Please slow down.' }, 429);
  }

  try {
    const body = await parseBody(req);
    const username = body.username || '';
    const password = body.password || '';

    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      const token = Buffer.from(
        JSON.stringify({ username, timestamp: Date.now() })
      ).toString('base64');

      return json(res, {
        success: true,
        token,
        message: 'Login successful',
      });
    }

    return json(res, { error: 'Invalid credentials' }, 401);
  } catch (err) {
    console.error('[admin/login] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

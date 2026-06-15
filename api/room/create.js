import {
  sanitize,
  generateRoomKey,
  json,
  parseBody,
  getClientIP,
  checkRateLimit,
} from '../_memory.js';
import { d1Query } from '../_db.js';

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
    const nickname = sanitize(body.nickname || 'Anonymous');

    if (!nickname || nickname.length < 1 || nickname.length > 30) {
      return json(res, { error: 'Nickname must be 1-30 characters' }, 400);
    }

    // Generate unique room key — check against DB
    let roomKey = generateRoomKey();
    let attempts = 0;
    while (attempts < 20) {
      const { results } = await d1Query(
        'SELECT room_key FROM rooms WHERE room_key = ? AND expires_at > ?',
        [roomKey, Date.now()]
      );
      if (results.length === 0) break;
      roomKey = generateRoomKey();
      attempts++;
    }

    const now = Date.now();
    const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours

    // Insert room
    await d1Query(
      'INSERT INTO rooms (room_key, created_at, expires_at) VALUES (?, ?, ?)',
      [roomKey, now, expiresAt]
    );

    // Insert participant
    await d1Query(
      'INSERT INTO participants (room_key, nickname, joined_at) VALUES (?, ?, ?)',
      [roomKey, nickname, now]
    );

    return json(res, {
      success: true,
      roomKey,
      message: 'Room created successfully',
    });
  } catch (err) {
    console.error('[room/create] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

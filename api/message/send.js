import {
  sanitize,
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
    const roomKey = sanitize(body.roomKey || '');
    const nickname = sanitize(body.nickname || '');
    const text = sanitize(body.text || '');

    if (!roomKey) {
      return json(res, { error: 'Room key is required' }, 400);
    }

    if (!nickname) {
      return json(res, { error: 'Nickname is required' }, 400);
    }

    if (!text || text.length < 1 || text.length > 1000) {
      return json(res, { error: 'Message must be 1-1000 characters' }, 400);
    }

    // Verify room exists and is not expired
    const { results: rooms } = await d1Query(
      'SELECT room_key FROM rooms WHERE room_key = ? AND expires_at > ?',
      [roomKey, Date.now()]
    );

    if (rooms.length === 0) {
      return json(res, { error: 'Room not found or has expired' }, 404);
    }

    // Verify participant
    const { results: parts } = await d1Query(
      'SELECT nickname FROM participants WHERE room_key = ? AND nickname = ?',
      [roomKey, nickname]
    );

    if (parts.length === 0) {
      return json(res, { error: 'You are not a participant of this room' }, 403);
    }

    const now = Date.now();
    const messageId = now.toString(36) + Math.random().toString(36).slice(2, 8);

    await d1Query(
      'INSERT INTO messages (id, room_key, nickname, text, timestamp) VALUES (?, ?, ?, ?, ?)',
      [messageId, roomKey, nickname, text, now]
    );

    return json(res, {
      success: true,
      message: {
        id: messageId,
        nickname,
        text,
        timestamp: now,
      },
    });
  } catch (err) {
    console.error('[message/send] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

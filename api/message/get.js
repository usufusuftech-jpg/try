import {
  sanitize,
  json,
  getClientIP,
  checkRateLimit,
} from '../_memory.js';
import { d1Query } from '../_db.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const roomKey = sanitize(url.searchParams.get('roomKey') || '');
  const since = parseInt(url.searchParams.get('since') || '0', 10);

  if (!roomKey) {
    return json(res, { error: 'Room key is required' }, 400);
  }

  const ip = getClientIP(req);
  if (!checkRateLimit(ip)) {
    return json(res, { error: 'Too many requests. Please slow down.' }, 429);
  }

  try {
    // Verify room exists and is not expired
    const { results: rooms } = await d1Query(
      'SELECT room_key, created_at FROM rooms WHERE room_key = ? AND expires_at > ?',
      [roomKey, Date.now()]
    );

    if (rooms.length === 0) {
      return json(res, { error: 'Room not found or has expired', expired: true }, 404);
    }

    // Get participants
    const { results: parts } = await d1Query(
      'SELECT nickname, joined_at FROM participants WHERE room_key = ?',
      [roomKey]
    );

    // Get messages, optionally after 'since' timestamp
    const { results: msgs } = await d1Query(
      since > 0
        ? 'SELECT id, nickname, text, timestamp FROM messages WHERE room_key = ? AND timestamp > ? ORDER BY timestamp ASC'
        : 'SELECT id, nickname, text, timestamp FROM messages WHERE room_key = ? ORDER BY timestamp ASC',
      since > 0 ? [roomKey, since] : [roomKey]
    );

    // Get total message count
    const { results: countResult } = await d1Query(
      'SELECT COUNT(*) as total FROM messages WHERE room_key = ?',
      [roomKey]
    );

    const messages = msgs.map(m => ({
      id: m.id,
      nickname: m.nickname,
      text: m.text,
      timestamp: m.timestamp,
    }));

    return json(res, {
      roomKey,
      participants: parts.map(p => ({ nickname: p.nickname, joinedAt: p.joined_at })),
      messages,
      totalMessages: countResult[0]?.total || 0,
      latestTimestamp: messages.length > 0 ? messages[messages.length - 1].timestamp : 0,
    });
  } catch (err) {
    console.error('[message/get] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

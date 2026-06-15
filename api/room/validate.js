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

    if (!roomKey) {
      return json(res, { error: 'Room key is required' }, 400);
    }

    // Check if room exists and is not expired
    const { results: rooms } = await d1Query(
      'SELECT room_key, created_at, expires_at FROM rooms WHERE room_key = ? AND expires_at > ?',
      [roomKey, Date.now()]
    );

    if (rooms.length === 0) {
      return json(res, { error: 'Room not found or has expired' }, 404);
    }

    // Count participants
    const { results: parts } = await d1Query(
      'SELECT COUNT(*) as count FROM participants WHERE room_key = ?',
      [roomKey]
    );

    const participantCount = parts[0]?.count || 0;

    return json(res, {
      valid: true,
      roomKey: rooms[0].room_key,
      participants: participantCount,
      maxParticipants: 2,
      createdAt: rooms[0].created_at,
    });
  } catch (err) {
    console.error('[room/validate] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

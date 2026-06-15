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
  res.setHeader('Access-Control-Allow-Methods', 'DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'DELETE') {
    return json(res, { error: 'Method not allowed' }, 405);
  }

  const ip = getClientIP(req);
  if (!checkRateLimit(ip)) {
    return json(res, { error: 'Too many requests. Please slow down.' }, 429);
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return json(res, { error: 'Unauthorized' }, 401);
  }

  try {
    const token = authHeader.slice(7);
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
    if (Date.now() - decoded.timestamp > 24 * 60 * 60 * 1000) {
      return json(res, { error: 'Token expired' }, 401);
    }
  } catch {
    return json(res, { error: 'Invalid token' }, 401);
  }

  try {
    const body = await parseBody(req);
    const roomKey = sanitize(body.roomKey || '');

    if (!roomKey) {
      return json(res, { error: 'Room key is required' }, 400);
    }

    // Check room exists
    const { results: rooms } = await d1Query(
      'SELECT room_key FROM rooms WHERE room_key = ?',
      [roomKey]
    );

    if (rooms.length === 0) {
      return json(res, { error: 'Room not found' }, 404);
    }

    // Delete in order: messages, participants, room
    // Foreign keys with ON DELETE CASCADE would handle this,
    // but explicit deletion is safer across D1 versions
    await d1Query('DELETE FROM messages WHERE room_key = ?', [roomKey]);
    await d1Query('DELETE FROM participants WHERE room_key = ?', [roomKey]);
    await d1Query('DELETE FROM rooms WHERE room_key = ?', [roomKey]);

    return json(res, {
      success: true,
      message: `Room ${roomKey} has been deleted`,
    });
  } catch (err) {
    console.error('[admin/deleteRoom] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

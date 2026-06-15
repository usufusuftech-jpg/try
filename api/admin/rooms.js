import {
  json,
  getClientIP,
  checkRateLimit,
} from '../_memory.js';
import { d1Query } from '../_db.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'GET') {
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
    const now = Date.now();

    // Get all non-expired rooms
    const { results: rooms } = await d1Query(
      `SELECT room_key, created_at, expires_at FROM rooms WHERE expires_at > ? ORDER BY created_at DESC`,
      [now]
    );

    // Get participant counts and message counts per room
    const roomList = [];
    for (const room of rooms) {
      const { results: parts } = await d1Query(
        'SELECT nickname, joined_at FROM participants WHERE room_key = ?',
        [room.room_key]
      );

      const { results: msgCount } = await d1Query(
        'SELECT COUNT(*) as count FROM messages WHERE room_key = ?',
        [room.room_key]
      );

      roomList.push({
        roomKey: room.room_key,
        participants: parts.map(p => ({ nickname: p.nickname, joinedAt: p.joined_at })),
        participantCount: parts.length,
        messageCount: msgCount[0]?.count || 0,
        createdAt: room.created_at,
        age: Math.floor((now - room.created_at) / 1000 / 60),
      });
    }

    // Total messages across all rooms
    const { results: totalMsgResult } = await d1Query(
      'SELECT COUNT(*) as total FROM messages'
    );
    const totalMessages = totalMsgResult[0]?.total || 0;

    // Room/store counts
    const { results: roomCount } = await d1Query(
      'SELECT COUNT(*) as count FROM rooms WHERE expires_at > ?',
      [now]
    );

    return json(res, {
      rooms: roomList,
      total: roomList.length,
      totalMessages,
      memoryUsage: {
        rooms: roomCount[0]?.count || 0,
        messageStoreSize: roomList.length,
      },
    });
  } catch (err) {
    console.error('[admin/rooms] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

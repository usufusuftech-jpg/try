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
    const nickname = sanitize(body.nickname || 'Anonymous');

    if (!roomKey) {
      return json(res, { error: 'Room key is required' }, 400);
    }

    if (!nickname || nickname.length < 1 || nickname.length > 30) {
      return json(res, { error: 'Nickname must be 1-30 characters' }, 400);
    }

    // Find non-expired room
    const { results: rooms } = await d1Query(
      'SELECT room_key, created_at, expires_at FROM rooms WHERE room_key = ? AND expires_at > ?',
      [roomKey, Date.now()]
    );

    if (rooms.length === 0) {
      return json(res, { error: 'Room not found or has expired' }, 404);
    }

    // Count current participants
    const { results: parts } = await d1Query(
      'SELECT COUNT(*) as count FROM participants WHERE room_key = ?',
      [roomKey]
    );

    const participantCount = parts[0]?.count || 0;

    if (participantCount >= 2) {
      return json(res, { error: 'Room is full (max 2 participants)' }, 403);
    }

    // Check if nickname already in room
    const { results: existing } = await d1Query(
      'SELECT nickname FROM participants WHERE room_key = ? AND nickname = ?',
      [roomKey, nickname]
    );

    if (existing.length > 0) {
      return json(res, { error: 'This nickname is already in the room' }, 409);
    }

    // Add participant
    await d1Query(
      'INSERT INTO participants (room_key, nickname, joined_at) VALUES (?, ?, ?)',
      [roomKey, nickname, Date.now()]
    );

    // Get all participants
    const { results: allParts } = await d1Query(
      'SELECT nickname, joined_at FROM participants WHERE room_key = ?',
      [roomKey]
    );

    return json(res, {
      success: true,
      roomKey,
      participants: allParts.map(p => ({ nickname: p.nickname, joinedAt: p.joined_at })),
      message: 'Joined room successfully',
    });
  } catch (err) {
    console.error('[room/join] Error:', err);
    return json(res, { error: err.message || 'Internal server error' }, 500);
  }
}

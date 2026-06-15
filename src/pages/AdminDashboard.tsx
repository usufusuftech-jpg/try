import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';

interface RoomInfo {
  roomKey: string;
  participants: { nickname: string; joinedAt: number }[];
  participantCount: number;
  messageCount: number;
  createdAt: number;
  age: number;
}

export default function AdminDashboard() {
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [totalMessages, setTotalMessages] = useState(0);
  const [dbStats, setDbStats] = useState({ rooms: 0, messageStoreSize: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem('jubchathub-admin-token');

  const fetchRooms = useCallback(async () => {
    if (!token) {
      navigate('/admin/login');
      return;
    }

    try {
      const data = await api.admin.rooms(token);
      setRooms(data.rooms);
      setTotalMessages(data.totalMessages);
      setDbStats(data.memoryUsage);
    } catch (err: any) {
      if (err.message === 'Unauthorized' || err.message === 'Token expired' || err.message === 'Invalid token') {
        localStorage.removeItem('jubchathub-admin-token');
        navigate('/admin/login');
        return;
      }
      setError(err.message || 'Failed to fetch rooms');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 5000);
    return () => clearInterval(interval);
  }, [fetchRooms]);

  const handleDelete = async (roomKey: string) => {
    if (!token) return;
    setDeleting(true);
    try {
      await api.admin.deleteRoom(token, roomKey);
      setDeleteConfirm(null);
      fetchRooms();
    } catch (err: any) {
      setError(err.message || 'Failed to delete room');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('jubchathub-admin-token');
    navigate('/admin/login');
  };

  const formatAge = (minutes: number) => {
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-4 py-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Monitor and manage chat rooms</p>
        </div>
        <button
          onClick={handleLogout}
          className="px-4 py-2 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          Logout
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{dbStats.rooms}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Active Rooms</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalMessages}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Messages</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {rooms.reduce((sum, r) => sum + r.participantCount, 0)}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Participants</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{dbStats.messageStoreSize}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Msg Stores</p>
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-4 py-2 rounded-lg">
          {error}
        </p>
      )}

      {/* Rooms List */}
      <div className="space-y-3">
        <h3 className="font-semibold text-gray-900 dark:text-white">Active Rooms</h3>

        {rooms.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="h-12 w-12 mx-auto rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </div>
            <p className="text-gray-500 dark:text-gray-400">No active rooms</p>
          </div>
        ) : (
          rooms.map((room) => (
            <div
              key={room.roomKey}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="font-mono font-bold text-sm text-gray-900 dark:text-white">
                    {room.roomKey}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Created {formatAge(room.age)} • {room.messageCount} messages
                  </p>
                </div>
                <button
                  onClick={() => setDeleteConfirm(room.roomKey)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  Delete
                </button>
              </div>

              {/* Participants */}
              <div className="flex flex-wrap gap-2">
                {room.participants.map((p, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-700 text-xs text-gray-700 dark:text-gray-300"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    {p.nickname}
                  </span>
                ))}
                {room.participantCount === 0 && (
                  <span className="text-xs text-gray-400">No participants</span>
                )}
              </div>

              {/* Delete confirmation */}
              {deleteConfirm === room.roomKey && (
                <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-xs text-gray-500 dark:text-gray-400 flex-1">
                    Delete this room permanently?
                  </p>
                  <button
                    onClick={() => setDeleteConfirm(null)}
                    className="px-3 py-1 rounded-lg text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDelete(room.roomKey)}
                    disabled={deleting}
                    className="px-3 py-1 rounded-lg text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:bg-red-400 transition-colors"
                  >
                    {deleting ? 'Deleting...' : 'Confirm'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

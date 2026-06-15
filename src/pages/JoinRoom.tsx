import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';

export default function JoinRoom() {
  const [roomKey, setRoomKey] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const formatKey = (input: string) => {
    // Auto-format as XXXX-XXXX-XXXX
    let cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length > 12) cleaned = cleaned.slice(0, 12);
    let result = '';
    for (let i = 0; i < cleaned.length; i++) {
      if (i > 0 && i % 4 === 0) result += '-';
      result += cleaned[i];
    }
    return result;
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = roomKey.trim();
    const name = nickname.trim();

    if (!name) {
      setError('Please enter a nickname');
      return;
    }
    if (name.length > 30) {
      setError('Nickname must be 30 characters or less');
      return;
    }
    if (key.length !== 14) {
      setError('Please enter a valid room key (XXXX-XXXX-XXXX)');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // First validate the room exists
      await api.room.validate(key);
      // Then try to join
      await api.room.join(key, name);
      navigate(`/chat/${key}?nickname=${encodeURIComponent(name)}`);
    } catch (err: any) {
      setError(err.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Join Room</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Enter the room key shared with you
          </p>
        </div>

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Room Key
            </label>
            <input
              type="text"
              value={roomKey}
              onChange={(e) => setRoomKey(formatKey(e.target.value))}
              placeholder="XXXX-XXXX-XXXX"
              maxLength={14}
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-lg tracking-wider text-center placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Your Nickname
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g., Jordan"
              maxLength={30}
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-4 py-2 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-green-600 hover:bg-green-700 disabled:bg-green-400 dark:disabled:bg-green-800 text-white font-semibold transition-colors flex items-center justify-center gap-2"
          >
            {loading ? <LoadingSpinner size="sm" /> : null}
            {loading ? 'Joining...' : 'Join Room'}
          </button>
        </form>
      </div>
    </div>
  );
}

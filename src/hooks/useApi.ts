const API_BASE = '/api';

interface RequestOptions extends RequestInit {
  headers?: Record<string, string>;
}

async function request(path: string, options: RequestOptions = {}): Promise<any> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export const api = {
  room: {
    create: (nickname: string) =>
      request('/room/create', {
        method: 'POST',
        body: JSON.stringify({ nickname }),
      }),
    join: (roomKey: string, nickname: string) =>
      request('/room/join', {
        method: 'POST',
        body: JSON.stringify({ roomKey, nickname }),
      }),
    validate: (roomKey: string) =>
      request('/room/validate', {
        method: 'POST',
        body: JSON.stringify({ roomKey }),
      }),
  },
  message: {
    send: (roomKey: string, nickname: string, text: string) =>
      request('/message/send', {
        method: 'POST',
        body: JSON.stringify({ roomKey, nickname, text }),
      }),
    get: (roomKey: string, since: number = 0) =>
      request(`/message/get?roomKey=${encodeURIComponent(roomKey)}&since=${since}`),
  },
  admin: {
    login: (username: string, password: string) =>
      request('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    rooms: (token: string) =>
      request('/admin/rooms', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    deleteRoom: (token: string, roomKey: string) =>
      request('/admin/deleteRoom', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ roomKey }),
      }),
  },
};

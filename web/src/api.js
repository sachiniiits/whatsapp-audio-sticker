export const CLIENT_HEADERS = { 'X-Local-Client': 'sound-sticker-web' };

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(method, url, body) {
  const headers = { ...CLIENT_HEADERS };
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong.');
  return data;
}

export const api = {
  session: () => request('GET', '/api/session'),
  login: (password) => request('POST', '/api/login', { password }),
  logout: () => request('POST', '/api/logout'),
  status: () => request('GET', '/api/status'),
  visit: () => request('POST', '/api/visit'),
  link: () => request('POST', '/api/link'),
  unlink: () => request('POST', '/api/unlink'),
  send: (video, phone) => {
    const fd = new FormData();
    fd.append('phone', phone);
    fd.append('video', video);
    return request('POST', '/api/send', fd);
  },
  feedback: (sendId, result, device) => request('POST', '/api/feedback', { sendId, result, device }),
};

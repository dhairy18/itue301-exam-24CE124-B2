const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000';

const REQUEST_TIMEOUT_MS = 15000;

export const apiRequest = async (path, options = {}, token = null) => {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new Error('Invalid API path');
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: 'omit',
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    return {
      ok: response.ok,
      status: response.status,
      data,
      headers: response.headers,
    };
  } finally {
    clearTimeout(timer);
  }
};

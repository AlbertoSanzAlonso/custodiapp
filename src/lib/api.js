const TOKEN_KEY = 'custodiapp_auth_token';
const API_BASE = import.meta.env.VITE_API_URL || '';

export const isBackendConfigured = import.meta.env.VITE_OFFLINE_ONLY !== 'true';

const authListeners = new Set();

function notifyAuthChange(session) {
  authListeners.forEach((cb) => {
    try {
      cb(session);
    } catch (e) {
      console.error(e);
    }
  });
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      setStoredToken('');
      notifyAuthChange(null);
    }
    throw new Error(data?.error || `Error ${res.status}`);
  }

  return data;
}

export const authApi = {
  onAuthStateChange(callback) {
    authListeners.add(callback);
    return () => authListeners.delete(callback);
  },

  async getSession() {
    const token = getStoredToken();
    if (!token) return null;
    try {
      const data = await apiFetch('/api/auth', { method: 'GET' });
      return data?.user ? { user: data.user, token } : null;
    } catch {
      setStoredToken('');
      return null;
    }
  },

  async signUp({ email, password, displayName }) {
    const data = await apiFetch('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'register', email, password, displayName })
    });
    setStoredToken(data.token);
    const session = { user: data.user, token: data.token };
    notifyAuthChange(session);
    return session;
  },

  async signIn({ email, password }) {
    const data = await apiFetch('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', email, password })
    });
    setStoredToken(data.token);
    const session = { user: data.user, token: data.token };
    notifyAuthChange(session);
    return session;
  },

  signOut() {
    setStoredToken('');
    notifyAuthChange(null);
  },

  async requestPasswordReset(email) {
    return apiFetch('/api/auth', {
      method: 'POST',
      body: JSON.stringify({
        action: 'reset-request',
        email,
        origin: window.location.origin
      })
    });
  },

  async confirmPasswordReset(token, newPassword) {
    return apiFetch('/api/auth', {
      method: 'POST',
      body: JSON.stringify({
        action: 'reset-confirm',
        token,
        newPassword
      })
    });
  }
};

export const familyApi = {
  async getStatus(inviteToken = '') {
    const qs = inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : '';
    return apiFetch(`/api/family${qs}`, { method: 'GET' });
  },

  async createFamily({ name, role }) {
    return apiFetch('/api/family', {
      method: 'POST',
      body: JSON.stringify({ action: 'create', name, role })
    });
  },

  async createInvite(email) {
    return apiFetch('/api/family', {
      method: 'POST',
      body: JSON.stringify({ action: 'invite', email })
    });
  },

  async updateSettings(payload) {
    return apiFetch('/api/family', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }
};

export const dataApi = {
  async fetchAll() {
    return apiFetch('/api/data', { method: 'GET' });
  },

  async upsertDay({ dateKey, custody, note, photo }) {
    return apiFetch('/api/data', {
      method: 'POST',
      body: JSON.stringify({ resource: 'day', dateKey, custody, note, photo })
    });
  },

  async createChangeRequest(req) {
    return apiFetch('/api/data', {
      method: 'POST',
      body: JSON.stringify({ resource: 'change_request', ...req })
    });
  },

  async updateChangeRequest({ id, approvedMe, approvedMom }) {
    return apiFetch('/api/data', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'change_request', id, approvedMe, approvedMom })
    });
  },

  async deleteChangeRequest(id) {
    return apiFetch(`/api/data?resource=change_request&id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async createPayment(payment) {
    return apiFetch('/api/data', {
      method: 'POST',
      body: JSON.stringify({ resource: 'payment', ...payment })
    });
  },

  async updatePayment({ id, status, confirmedByReceiver }) {
    return apiFetch('/api/data', {
      method: 'PATCH',
      body: JSON.stringify({ resource: 'payment', id, status, confirmedByReceiver })
    });
  },

  async deletePayment(id) {
    return apiFetch(`/api/data?resource=payment&id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }
};

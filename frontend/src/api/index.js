import axios from 'axios'
import { useAuthStore } from '@store/authStore'

// In production (Netlify), VITE_API_URL is set to the deployed backend URL
// In local dev, Vite's proxy forwards /api → localhost:8000
const BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/v1`
  : '/api/v1'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Attach JWT to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 globally — force logout
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── Auth ─────────────────────────────────────────────────────
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updateMe: (data) => api.patch('/auth/me', data),
  logout: () => api.post('/auth/logout'),
}

// ── Bots ─────────────────────────────────────────────────────
export const botsApi = {
  list: (params) => api.get('/bots', { params }),
  get: (id) => api.get(`/bots/${id}`),
  create: (data) => api.post('/bots', data),
  update: (id, data) => api.put(`/bots/${id}`, data),
  delete: (id) => api.delete(`/bots/${id}`),
  embedScript: (id) => api.get(`/bots/${id}/embed-script`),
}

// ── Datasources ──────────────────────────────────────────────
export const datasourcesApi = {
  list: (botId) => api.get(`/bots/${botId}/datasources`),
  uploadFile: (botId, file) => {
    const form = new FormData()
    form.append('file', file)
    return api.post(`/bots/${botId}/datasources`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  addUrl: (botId, data) => api.post(`/bots/${botId}/datasources/url`, data),
  delete: (botId, dsId) => api.delete(`/bots/${botId}/datasources/${dsId}`),
}

// ── Conversations ─────────────────────────────────────────────
export const conversationsApi = {
  list: (botId, params) => api.get(`/bots/${botId}/conversations`, { params }),
  delete: (botId, sessionId) => api.delete(`/bots/${botId}/conversations/${sessionId}`),
}

// ── SSE stream helper ─────────────────────────────────────────
export function createChatStream(botId, message, sessionId, onToken, onDone, onError) {
  const token = useAuthStore.getState().token
  const params = new URLSearchParams({ message })
  if (sessionId) params.set('session_id', sessionId)

  const apiBase = import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}`
    : ''
  const url = `${apiBase}/api/v1/bots/${botId}/chat/stream?${params}`
  const evtSource = new EventSource(url, { withCredentials: false })

  // Manually attach auth header via fetch+ReadableStream instead
  // because EventSource doesn't support custom headers
  let ctrl = new AbortController()

  fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: ctrl.signal,
  }).then(async (res) => {
    if (!res.ok) { onError(`HTTP ${res.status}`); return }
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'token') onToken(data.content, data)
            if (data.type === 'done') onDone(data)
            if (data.type === 'error') onError(data.message)
            if (data.type === 'session') onDone({ session_id: data.session_id, partial: true })
          } catch {}
        }
      }
    }
  }).catch((e) => { if (e.name !== 'AbortError') onError(e.message) })

  return () => ctrl.abort()
}

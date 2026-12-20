// Thin fetch wrapper for the backend REST API.
// Every request carries X-Owner-Id: an anonymous per-browser UUID kept in localStorage.

const OWNER_KEY = 'chatapp.ownerId'
let cachedOwnerId = null

function newUuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  // Fallback for non-secure contexts (e.g. plain http on a LAN IP).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

// Empty in dev (Vite proxies /api); the backend origin in production.
export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export function getOwnerId() {
  if (cachedOwnerId) return cachedOwnerId
  try {
    cachedOwnerId = localStorage.getItem(OWNER_KEY)
  } catch {
    // Storage blocked: fall through and use an in-memory id for this tab.
  }
  if (!cachedOwnerId) {
    cachedOwnerId = newUuid()
    try {
      localStorage.setItem(OWNER_KEY, cachedOwnerId)
    } catch {
      // Ignore; the id just won't survive a reload.
    }
  }
  return cachedOwnerId
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function apiHeaders(extra = {}) {
  return { 'X-Owner-Id': getOwnerId(), ...extra }
}

/** Turns a non-2xx response into an ApiError, using the backend's ApiError.message when present. */
export async function toApiError(res) {
  let message
  try {
    message = (await res.json())?.message
  } catch {
    // Body was not JSON.
  }
  return new ApiError(res.status, message || `Request failed (${res.status})`)
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: apiHeaders(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?')
  }
  if (!res.ok) throw await toApiError(res)
  if (res.status === 204) return null
  return res.json()
}

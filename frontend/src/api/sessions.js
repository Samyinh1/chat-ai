import { request } from './client.js'

export const listSessions = () => request('/sessions')

export const createSession = (body = {}) => request('/sessions', { method: 'POST', body })

export const renameSession = (id, title) =>
  request(`/sessions/${id}`, { method: 'PATCH', body: { title } })

export const deleteSession = (id) => request(`/sessions/${id}`, { method: 'DELETE' })

export const listMessages = (id) => request(`/sessions/${id}/messages`)

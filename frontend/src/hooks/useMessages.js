import { useQuery } from '@tanstack/react-query'
import { listMessages } from '../api/sessions.js'

export const messagesKey = (sessionId) => ['messages', sessionId]

export function useMessages(sessionId) {
  return useQuery({
    queryKey: messagesKey(sessionId),
    queryFn: () => listMessages(sessionId),
    enabled: Boolean(sessionId),
    // A 404 means the chat doesn't exist (or isn't ours); retrying won't help.
    retry: (count, err) => err?.status !== 404 && count < 1,
  })
}

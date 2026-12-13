import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createSession, deleteSession, listSessions, renameSession } from '../api/sessions.js'
import { messagesKey } from './useMessages.js'

export const sessionsKey = ['sessions']

export function useSessions() {
  return useQuery({ queryKey: sessionsKey, queryFn: listSessions })
}

export function useCreateSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createSession,
    onSuccess: (session) => {
      qc.setQueryData(sessionsKey, (list) => [session, ...(list ?? [])])
      // A brand-new chat has no messages; seed the cache so ChatPage doesn't fetch and race the stream.
      qc.setQueryData(messagesKey(session.id), [])
    },
  })
}

export function useRenameSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, title }) => renameSession(id, title),
    onMutate: async ({ id, title }) => {
      await qc.cancelQueries({ queryKey: sessionsKey })
      const previous = qc.getQueryData(sessionsKey)
      qc.setQueryData(sessionsKey, (list) => list?.map((s) => (s.id === id ? { ...s, title } : s)))
      return { previous }
    },
    onError: (_err, _vars, ctx) => qc.setQueryData(sessionsKey, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: sessionsKey }),
  })
}

export function useDeleteSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => deleteSession(id),
    onSuccess: (_data, id) => {
      qc.setQueryData(sessionsKey, (list) => list?.filter((s) => s.id !== id))
      qc.removeQueries({ queryKey: messagesKey(id) })
    },
  })
}

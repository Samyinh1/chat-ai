import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { streamMessage } from '../api/stream.js'
import { messagesKey } from './useMessages.js'
import { sessionsKey } from './useSessions.js'

// After Stop, the backend saves the partial reply when its next write fails. Give it a moment
// before refetching so the STOPPED message is usually in the list we get back.
const STOP_SETTLE_MS = 400

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Sends a message to a session and streams the reply.
 * Returns { pendingMessages, streaming, error, send, stop, clearError }.
 * pendingMessages are local (optimistic) user/assistant messages to append after the server list;
 * their ids switch to the real ids as soon as the server reports them, so callers can de-duplicate.
 */
export function useChatStream(sessionId) {
  const qc = useQueryClient()
  const [pending, setPending] = useState(null) // { user, assistant }
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState(null)
  const controllerRef = useRef(null)
  const mountedRef = useRef(true)

  // Abort the stream when the page really unmounts. Deferred so React StrictMode's
  // simulated unmount/remount in dev doesn't kill a stream that was just started.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      setTimeout(() => {
        if (!mountedRef.current) controllerRef.current?.abort()
      }, 0)
    }
  }, [])

  const send = useCallback(
    async (content) => {
      if (controllerRef.current) return
      const controller = new AbortController()
      controllerRef.current = controller

      // A reply stopped earlier may only have been saved after our last refetch.
      if (pending) await qc.refetchQueries({ queryKey: messagesKey(sessionId) })

      let userMessageId = null
      let assistantId = null
      setError(null)
      setStreaming(true)
      setPending({
        user: { id: 'pending-user', role: 'user', content, status: 'COMPLETE' },
        assistant: { id: 'pending-assistant', role: 'assistant', content: '', status: 'STREAMING' },
      })

      const onEvent = ({ event, data }) => {
        if (!mountedRef.current) return
        switch (event) {
          case 'start':
            userMessageId = data.userMessageId
            setPending((p) => p && { ...p, user: { ...p.user, id: userMessageId } })
            break
          case 'token':
            setPending((p) => p && { ...p, assistant: { ...p.assistant, content: p.assistant.content + data.text } })
            break
          case 'title':
            qc.setQueryData(sessionsKey, (list) =>
              list?.map((s) => (s.id === sessionId ? { ...s, title: data.title } : s)),
            )
            break
          case 'done':
            assistantId = data.messageId
            setPending((p) => p && { ...p, assistant: { ...p.assistant, id: assistantId, status: 'COMPLETE' } })
            break
          case 'error':
            assistantId = data.messageId
            setError(data.message || 'Something went wrong while generating the reply.')
            setPending((p) => p && { ...p, assistant: { ...p.assistant, id: assistantId, status: 'ERROR' } })
            break
          default:
            break
        }
      }

      let aborted = false
      try {
        await streamMessage(sessionId, content, { signal: controller.signal, onEvent })
      } catch (e) {
        if (e.name === 'AbortError') aborted = true
        else if (mountedRef.current) setError(e.message || 'Failed to send message.')
      } finally {
        controllerRef.current = null
      }
      if (!mountedRef.current) {
        qc.invalidateQueries({ queryKey: sessionsKey })
        qc.invalidateQueries({ queryKey: messagesKey(sessionId) })
        return
      }
      setStreaming(false)
      setPending((p) => p && { ...p, assistant: { ...p.assistant, status: aborted ? 'STOPPED' : p.assistant.status } })

      if (aborted) await sleep(STOP_SETTLE_MS)
      await Promise.all([
        qc.invalidateQueries({ queryKey: messagesKey(sessionId) }),
        qc.invalidateQueries({ queryKey: sessionsKey }),
      ])
      if (!mountedRef.current) return

      const list = qc.getQueryData(messagesKey(sessionId)) ?? []
      const userIdx = userMessageId ? list.findIndex((m) => m.id === userMessageId) : -1
      const replySaved = assistantId != null || (userIdx !== -1 && userIdx < list.length - 1)
      // Keep a stopped reply on screen until the server has it (next send refetches); otherwise
      // the server list now holds everything and the optimistic copies can go.
      setPending((p) => (p && aborted && !replySaved && p.assistant.content ? p : null))
    },
    [qc, sessionId, pending],
  )

  const stop = useCallback(() => controllerRef.current?.abort(), [])
  const clearError = useCallback(() => setError(null), [])

  const pendingMessages = useMemo(() => {
    if (!pending) return []
    const out = [pending.user]
    if (pending.assistant.content || pending.assistant.status === 'STREAMING') out.push(pending.assistant)
    return out
  }, [pending])

  return { pendingMessages, streaming, error, send, stop, clearError }
}

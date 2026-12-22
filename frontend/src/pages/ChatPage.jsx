import { useEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import MessageList from '../components/MessageList.jsx'
import Composer from '../components/Composer.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { MessageListSkeleton } from '../components/Skeletons.jsx'
import { useMessages } from '../hooks/useMessages.js'
import { useChatStream } from '../hooks/useChatStream.js'

/** Rendered with key={sessionId}, so all local state resets when switching chats. */
export default function ChatPage({ sessionId }) {
  const { data: serverMessages, isPending, error, refetch } = useMessages(sessionId)
  const { pendingMessages, streaming, error: streamError, send, stop, clearError } = useChatStream(sessionId)
  const location = useLocation()
  const navigate = useNavigate()
  const initialSent = useRef(false)

  // First message handed over by NewChatPage.
  useEffect(() => {
    const initial = location.state?.initialMessage
    if (!initial || initialSent.current) return
    initialSent.current = true
    navigate(location.pathname, { replace: true, state: null })
    send(initial)
  }, [location.state, location.pathname, navigate, send])

  const messages = useMemo(() => {
    const base = serverMessages ?? []
    const ids = new Set(base.map((m) => m.id))
    return [...base, ...pendingMessages.filter((m) => !ids.has(m.id))]
  }, [serverMessages, pendingMessages])

  if (error?.status === 404) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <p>Chat not found.</p>
        <Link to="/" className="font-medium text-indigo-600 hover:underline">
          Start a new chat
        </Link>
      </div>
    )
  }

  return (
    <>
      {isPending && pendingMessages.length === 0 ? (
        <MessageListSkeleton />
      ) : error && !serverMessages ? (
        <div className="flex-1 p-4">
          <ErrorBanner className="mx-auto max-w-3xl" message={error.message} onRetry={() => refetch()} />
        </div>
      ) : (
        <MessageList messages={messages} />
      )}
      {streamError && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-2">
          <ErrorBanner message={streamError} onDismiss={clearError} />
        </div>
      )}
      <Composer onSend={send} onStop={stop} streaming={streaming} />
    </>
  )
}

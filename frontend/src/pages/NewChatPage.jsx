import { useNavigate } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import Composer from '../components/Composer.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { useCreateSession } from '../hooks/useSessions.js'

export default function NewChatPage() {
  const navigate = useNavigate()
  const create = useCreateSession()

  // Create the session, then hand the first message to ChatPage, which streams it.
  const handleSend = (text) => {
    if (create.isPending) return
    create.mutate(
      {},
      { onSuccess: (session) => navigate(`/chat/${session.id}`, { state: { initialMessage: text } }) },
    )
  }

  return (
    <>
      <EmptyState onPick={handleSend} />
      {create.error && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-2">
          <ErrorBanner message={create.error.message} onDismiss={() => create.reset()} />
        </div>
      )}
      <Composer onSend={handleSend} streaming={create.isPending} />
    </>
  )
}

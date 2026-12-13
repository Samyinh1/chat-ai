import { useState } from 'react'
import { NavLink, useMatch, useNavigate } from 'react-router-dom'
import { useDeleteSession, useRenameSession, useSessions } from '../hooks/useSessions.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import ErrorBanner from './ErrorBanner.jsx'
import { SessionListSkeleton } from './Skeletons.jsx'

const MAX_TITLE_CHARS = 120

function SessionItem({ session, onNavigate, onDelete }) {
  const rename = useRenameSession()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(session.title)

  const startEdit = () => {
    setDraft(session.title)
    setEditing(true)
  }

  const commit = () => {
    const title = draft.trim()
    setEditing(false)
    if (title && title !== session.title) rename.mutate({ id: session.id, title })
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        maxLength={MAX_TITLE_CHARS}
        aria-label="Chat title"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          else if (e.key === 'Escape') setEditing(false)
        }}
        className="w-full rounded-lg border border-indigo-400 bg-white px-3 py-2 text-sm outline-none dark:bg-gray-900"
      />
    )
  }

  return (
    <div className="group relative">
      <NavLink
        to={`/chat/${session.id}`}
        onClick={onNavigate}
        title={session.title}
        className={({ isActive }) =>
          `block truncate rounded-lg py-2 pl-3 pr-16 text-sm ${
            isActive
              ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-100'
              : 'hover:bg-gray-200 dark:hover:bg-gray-800'
          }`
        }
      >
        {session.title}
      </NavLink>
      <div className="absolute inset-y-0 right-1 flex items-center gap-0.5 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Rename ${session.title}`}
          className="rounded p-1 text-xs text-gray-500 hover:bg-gray-300 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-gray-100"
        >
          ✎
        </button>
        <button
          type="button"
          onClick={() => onDelete(session)}
          aria-label={`Delete ${session.title}`}
          className="rounded p-1 text-xs text-gray-500 hover:bg-gray-300 hover:text-red-600 dark:hover:bg-gray-700"
        >
          🗑
        </button>
      </div>
    </div>
  )
}

export default function Sidebar({ onNavigate }) {
  const navigate = useNavigate()
  const activeId = useMatch('/chat/:sessionId')?.params.sessionId
  const { data: sessions, isPending, error, refetch } = useSessions()
  const del = useDeleteSession()
  const [toDelete, setToDelete] = useState(null)

  const confirmDelete = () => {
    const target = toDelete
    del.mutate(target.id, {
      onSuccess: () => {
        setToDelete(null)
        if (target.id === activeId) navigate('/', { replace: true })
      },
    })
  }

  return (
    <nav className="flex h-full flex-col p-3" aria-label="Chat sessions">
      <button
        type="button"
        className="mb-3 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        onClick={() => {
          navigate('/')
          onNavigate?.()
        }}
      >
        + New chat
      </button>

      <div className="flex-1 overflow-y-auto">
        {isPending ? (
          <SessionListSkeleton />
        ) : error ? (
          <ErrorBanner message={error.message} onRetry={() => refetch()} />
        ) : sessions.length === 0 ? (
          <p className="px-3 py-2 text-sm text-gray-500">No chats yet.</p>
        ) : (
          <ul className="space-y-1">
            {sessions.map((s) => (
              <li key={s.id}>
                <SessionItem session={s} onNavigate={onNavigate} onDelete={setToDelete} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={toDelete != null}
        title="Delete chat?"
        message={toDelete && `"${toDelete.title}" and all its messages will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        busy={del.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          setToDelete(null)
          del.reset()
        }}
      />
      {del.error && !toDelete && <ErrorBanner className="mt-2" message={del.error.message} onDismiss={() => del.reset()} />}
    </nav>
  )
}

import { useState } from 'react'
import { NavLink, useMatch, useNavigate } from 'react-router-dom'
import { useDeleteSession, useRenameSession, useSessions } from '../hooks/useSessions.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import ErrorBanner from './ErrorBanner.jsx'
import { BotAvatar, ChatIcon, PencilIcon, PlusIcon, TrashIcon } from './Icons.jsx'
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
        className="w-full rounded-xl border border-indigo-400 bg-white px-3 py-2 text-sm outline-none ring-4 ring-indigo-500/10 dark:bg-slate-900"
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
          `flex items-center gap-2.5 rounded-xl py-2.5 pl-3 pr-16 text-sm transition-colors ${
            isActive
              ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`
        }
      >
        <ChatIcon size={16} className="opacity-70" />
        <span className="truncate">{session.title}</span>
      </NavLink>
      <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Rename ${session.title}`}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-700 dark:hover:text-slate-100"
        >
          <PencilIcon size={15} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(session)}
          aria-label={`Delete ${session.title}`}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-500/20 dark:hover:text-red-400"
        >
          <TrashIcon size={15} />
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
    <nav className="flex h-full flex-col p-4" aria-label="Chat sessions">
      <div className="mb-5 flex items-center gap-3 px-1">
        <BotAvatar size={36} />
        <div className="leading-tight">
          <p className="text-base font-semibold">AI Chat</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Your assistant</p>
        </div>
      </div>

      <button
        type="button"
        className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-indigo-600 hover:to-violet-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        onClick={() => {
          navigate('/')
          onNavigate?.()
        }}
      >
        <PlusIcon size={16} />
        New chat
      </button>

      <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent</p>

      <div className="-mr-1 flex-1 overflow-y-auto pr-1">
        {isPending ? (
          <SessionListSkeleton />
        ) : error ? (
          <ErrorBanner message={error.message} onRetry={() => refetch()} />
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-slate-500">
            <ChatIcon size={24} className="opacity-40" />
            <p>No chats yet.</p>
          </div>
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

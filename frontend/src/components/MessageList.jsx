import MessageBubble from './MessageBubble.jsx'
import { ArrowDownIcon } from './Icons.jsx'
import { useAutoScroll } from '../hooks/useAutoScroll.js'

export default function MessageList({ messages, footer }) {
  const { containerRef, onScroll, pinned, scrollToBottom } = useAutoScroll(messages)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={containerRef} onScroll={onScroll} role="log" aria-live="polite" className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-500">No messages yet. Say hello!</p>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {footer}
        </div>
      </div>
      {!pinned && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          aria-label="Scroll to latest message"
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-lg transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowDownIcon size={14} /> Latest
        </button>
      )}
    </div>
  )
}

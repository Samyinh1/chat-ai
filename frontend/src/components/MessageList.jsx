import MessageBubble from './MessageBubble.jsx'
import { useAutoScroll } from '../hooks/useAutoScroll.js'

export default function MessageList({ messages, footer }) {
  const { containerRef, onScroll, pinned, scrollToBottom } = useAutoScroll(messages)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={containerRef} onScroll={onScroll} role="log" aria-live="polite" className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <p className="py-10 text-center text-sm text-gray-500">No messages yet. Say hello!</p>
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
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-gray-300 bg-white px-3 py-1 text-xs shadow hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700"
        >
          ↓ Latest
        </button>
      )}
    </div>
  )
}

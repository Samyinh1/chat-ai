import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import CodeBlock from './CodeBlock.jsx'

const markdownComponents = {
  pre: CodeBlock,
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Assistant is typing">
      {[0, 150, 300].map((d) => (
        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-current opacity-60" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  )
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user'
  const streaming = message.status === 'STREAMING'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] min-w-0 rounded-2xl px-4 py-2 text-sm ${
          isUser
            ? 'bg-indigo-600 text-white'
            : 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100'
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : streaming && !message.content ? (
          <TypingDots />
        ) : (
          <div className="markdown break-words">
            <ReactMarkdown components={markdownComponents}>{message.content}</ReactMarkdown>
            {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-current align-text-bottom" />}
          </div>
        )}
        {message.status === 'STOPPED' && <p className="mt-1 text-xs italic opacity-70">Stopped</p>}
        {message.status === 'ERROR' && <p className="mt-1 text-xs text-red-500">Reply failed</p>}
      </div>
    </div>
  )
}

export default memo(MessageBubble)

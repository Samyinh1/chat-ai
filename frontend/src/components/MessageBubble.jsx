import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import CodeBlock from './CodeBlock.jsx'
import { AlertIcon, BotAvatar, UserIcon } from './Icons.jsx'

const markdownComponents = {
  pre: CodeBlock,
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1.5" aria-label="Assistant is typing">
      {[0, 150, 300].map((d) => (
        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-current opacity-50" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  )
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user'
  const streaming = message.status === 'STREAMING'

  return (
    <div className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      {isUser ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200" aria-hidden="true">
          <UserIcon size={16} />
        </span>
      ) : (
        <BotAvatar size={32} />
      )}
      <div
        className={`max-w-[85%] min-w-0 px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
          isUser
            ? 'rounded-2xl rounded-tr-md bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
            : 'rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : streaming && !message.content ? (
          <TypingDots />
        ) : (
          <div className="markdown break-words">
            <ReactMarkdown components={markdownComponents}>{message.content}</ReactMarkdown>
            {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-current align-text-bottom" />}
          </div>
        )}
        {message.status === 'STOPPED' && <p className="mt-1.5 text-xs italic opacity-70">Stopped</p>}
        {message.status === 'ERROR' && (
          <p className="mt-1.5 flex items-center gap-1 text-xs text-red-500">
            <AlertIcon size={13} /> Reply failed
          </p>
        )}
      </div>
    </div>
  )
}

export default memo(MessageBubble)

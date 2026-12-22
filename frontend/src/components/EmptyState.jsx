import { BookIcon, BotAvatar, BugIcon, CodeIcon, LayersIcon } from './Icons.jsx'

const SUGGESTIONS = [
  { text: 'Explain how Server-Sent Events work', Icon: BookIcon, tint: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  { text: 'Write a Spring Boot REST controller', Icon: CodeIcon, tint: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { text: 'Summarize the pros and cons of microservices', Icon: LayersIcon, tint: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  { text: 'Help me debug a React re-render issue', Icon: BugIcon, tint: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
]

export default function EmptyState({ onPick }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto p-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <BotAvatar size={64} className="!rounded-2xl shadow-lg shadow-indigo-500/30" />
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">How can I help you today?</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Ask anything, or start with one of these ideas.</p>
        </div>
      </div>
      <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map(({ text, Icon, tint }) => (
          <button
            key={text}
            type="button"
            onClick={() => onPick?.(text)}
            className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left text-sm shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-indigo-500/60"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tint}`}>
              <Icon size={18} />
            </span>
            <span className="pt-1.5 font-medium text-slate-700 dark:text-slate-200">{text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

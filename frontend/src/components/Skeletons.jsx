const bar = 'animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800'

export function SessionListSkeleton({ rows = 6 }) {
  return (
    <ul className="space-y-2 px-1" aria-label="Loading chats" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className={`${bar} h-8`} style={{ width: `${70 + ((i * 13) % 30)}%` }} />
      ))}
    </ul>
  )
}

export function MessageListSkeleton() {
  return (
    <div className="flex-1 p-4" aria-label="Loading messages" aria-busy="true">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className={`${bar} h-10 w-1/2 self-end rounded-2xl`} />
        <div className={`${bar} h-24 w-3/4 rounded-2xl`} />
        <div className={`${bar} h-10 w-1/3 self-end rounded-2xl`} />
        <div className={`${bar} h-16 w-2/3 rounded-2xl`} />
      </div>
    </div>
  )
}

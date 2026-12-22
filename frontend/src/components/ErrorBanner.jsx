import { AlertIcon, CloseIcon } from './Icons.jsx'

export default function ErrorBanner({ message, onRetry, onDismiss, className = '' }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200 ${className}`}
    >
      <AlertIcon size={18} className="mt-0.5 text-red-500" />
      <p className="flex-1">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-medium underline hover:no-underline">
          Retry
        </button>
      )}
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss error" className="opacity-70 hover:opacity-100">
          <CloseIcon size={16} />
        </button>
      )}
    </div>
  )
}

import { useRef, useState } from 'react'
import { MAX_MESSAGE_CHARS } from '../lib/constants.js'
import { SendIcon, StopIcon } from './Icons.jsx'

export default function Composer({ onSend, onStop, streaming = false }) {
  const [value, setValue] = useState('')
  const ref = useRef(null)

  const resize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }

  const tooLong = value.length > MAX_MESSAGE_CHARS

  const submit = () => {
    const text = value.trim()
    if (!text || streaming || tooLong) return
    onSend?.(text)
    setValue('')
    requestAnimationFrame(resize)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    } else if (e.key === 'Escape' && streaming) {
      onStop?.()
    }
  }

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-sm transition focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800">
        <textarea
          ref={ref}
          rows={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            resize()
          }}
          onKeyDown={onKeyDown}
          disabled={streaming}
          placeholder="Send a message..."
          aria-label="Message"
          className="max-h-52 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-400 disabled:opacity-60"
        />
        {streaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm transition hover:bg-red-500"
          >
            <StopIcon size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim() || tooLong}
            aria-label="Send message"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <SendIcon size={18} />
          </button>
        )}
      </div>
      {tooLong ? (
        <p className="mx-auto mt-2 max-w-3xl px-2 text-xs text-red-500" role="alert">
          Message exceeds {MAX_MESSAGE_CHARS} characters ({value.length}).
        </p>
      ) : (
        <p className="mx-auto mt-2 hidden max-w-3xl px-2 text-center text-xs text-slate-400 sm:block">
          Enter to send · Shift+Enter for a new line
        </p>
      )}
    </div>
  )
}

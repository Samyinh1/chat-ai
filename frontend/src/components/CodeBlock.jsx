import { Children, isValidElement, useEffect, useRef, useState } from 'react'
import { CheckIcon, CopyIcon } from './Icons.jsx'

function textOf(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) return textOf(node.props.children)
  return ''
}

/** Replaces react-markdown's <pre>: fenced code with a language label and a copy button. */
export default function CodeBlock({ children }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const code = Children.toArray(children).find(isValidElement)
  const className = code?.props?.className ?? ''
  const language = /language-([\w+#-]+)/.exec(className)?.[1]
  const text = textOf(code?.props?.children ?? children).replace(/\n$/, '')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard blocked (permissions / insecure context); nothing useful to do.
    }
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-xl border border-slate-700 bg-slate-950 text-slate-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-400">
        <span className="font-medium uppercase tracking-wide">{language ?? 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-800 hover:text-slate-100"
          aria-label={copied ? 'Copied' : 'Copy code'}
        >
          {copied ? <CheckIcon size={14} className="text-emerald-400" /> : <CopyIcon size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed">
        <code>{text}</code>
      </pre>
    </div>
  )
}

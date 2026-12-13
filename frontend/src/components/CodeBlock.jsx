import { Children, isValidElement, useEffect, useRef, useState } from 'react'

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
    <div className="not-prose my-2 overflow-hidden rounded-lg border border-gray-700 bg-gray-950 text-gray-100">
      <div className="flex items-center justify-between border-b border-gray-800 px-3 py-1 text-xs text-gray-400">
        <span>{language ?? 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="rounded px-2 py-0.5 hover:bg-gray-800 hover:text-gray-100"
          aria-label={copied ? 'Copied' : 'Copy code'}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed">
        <code>{text}</code>
      </pre>
    </div>
  )
}

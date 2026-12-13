import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { SCROLL_PIN_THRESHOLD_PX } from '../lib/constants.js'

/**
 * Keeps a scroll container pinned to the bottom while content grows, unless the user
 * has scrolled up to read. Pass a value that changes whenever content changes.
 */
export function useAutoScroll(trigger) {
  const containerRef = useRef(null)
  const pinnedRef = useRef(true)
  const [pinned, setPinned] = useState(true)

  const onScroll = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const next = distance <= SCROLL_PIN_THRESHOLD_PX
    if (next !== pinnedRef.current) {
      pinnedRef.current = next
      setPinned(next)
    }
  }, [])

  const scrollToBottom = useCallback((behavior = 'auto') => {
    const el = containerRef.current
    if (!el) return
    el.scrollTo?.({ top: el.scrollHeight, behavior })
    pinnedRef.current = true
    setPinned(true)
  }, [])

  useLayoutEffect(() => {
    const el = containerRef.current
    if (el && pinnedRef.current) el.scrollTop = el.scrollHeight
  }, [trigger])

  return { containerRef, onScroll, pinned, scrollToBottom }
}

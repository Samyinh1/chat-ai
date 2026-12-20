import { API_BASE, ApiError, apiHeaders, toApiError } from './client.js'

/**
 * Incremental Server-Sent Events parser. Feed it decoded text chunks in any split;
 * it calls onEvent({ event, data }) for each complete event. JSON data is parsed.
 */
export function createSseParser(onEvent) {
  let buffer = ''

  const dispatch = (block) => {
    let event = 'message'
    const data = []
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue
      const colon = line.indexOf(':')
      const field = colon === -1 ? line : line.slice(0, colon)
      let value = colon === -1 ? '' : line.slice(colon + 1)
      if (value.startsWith(' ')) value = value.slice(1)
      if (field === 'event') event = value
      else if (field === 'data') data.push(value)
    }
    if (data.length === 0) return
    const raw = data.join('\n')
    let parsed = raw
    try {
      parsed = JSON.parse(raw)
    } catch {
      // Not JSON; hand over the raw string.
    }
    onEvent({ event, data: parsed })
  }

  return {
    push(chunk) {
      buffer += chunk.replace(/\r\n?/g, '\n')
      let idx
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, idx)
        buffer = buffer.slice(idx + 2)
        dispatch(block)
      }
    },
    end() {
      if (buffer.trim()) dispatch(buffer)
      buffer = ''
    },
  }
}

/**
 * POST a message and stream the reply. Resolves when the stream ends; rejects with
 * ApiError for HTTP failures and AbortError when `signal` is aborted.
 * Events: start {userMessageId}, token {text}, title {title}, done {...}, error {code, message, messageId}.
 */
export async function streamMessage(sessionId, content, { signal, onEvent }) {
  let res
  try {
    res = await fetch(`${API_BASE}/api/sessions/${sessionId}/messages`, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
      body: JSON.stringify({ content }),
      signal,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?')
  }
  if (!res.ok) throw await toApiError(res)
  if (!res.body) throw new ApiError(res.status, 'Streaming is not supported by this browser')

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const parser = createSseParser(onEvent)
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      parser.push(decoder.decode(value, { stream: true }))
    }
    parser.push(decoder.decode())
    parser.end()
  } finally {
    reader.releaseLock?.()
  }
}

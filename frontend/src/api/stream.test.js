import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSseParser, streamMessage } from './stream.js'
import { ApiError } from './client.js'

function collect() {
  const events = []
  const parser = createSseParser((e) => events.push(e))
  return { events, parser }
}

function sseResponse(chunks, init = {}) {
  const enc = new TextEncoder()
  const body = new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(enc.encode(c))
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' }, ...init })
}

describe('createSseParser', () => {
  it('parses Spring-style events (no space after colon) and JSON data', () => {
    const { events, parser } = collect()
    parser.push('event:start\ndata:{"userMessageId":"u1"}\n\nevent:token\ndata:{"text":"Hi"}\n\n')
    expect(events).toEqual([
      { event: 'start', data: { userMessageId: 'u1' } },
      { event: 'token', data: { text: 'Hi' } },
    ])
  })

  it('reassembles events split across chunks, including mid-field', () => {
    const { events, parser } = collect()
    parser.push('event: tok')
    parser.push('en\ndata: {"text":"a')
    parser.push('b"}\n')
    expect(events).toHaveLength(0)
    parser.push('\n')
    expect(events).toEqual([{ event: 'token', data: { text: 'ab' } }])
  })

  it('handles CRLF line endings, comments and multi-line data', () => {
    const { events, parser } = collect()
    parser.push(': keep-alive\r\n\r\nevent: note\r\ndata: line1\r\ndata: line2\r\n\r\n')
    expect(events).toEqual([{ event: 'note', data: 'line1\nline2' }])
  })

  it('defaults the event name to "message" and flushes a trailing event on end()', () => {
    const { events, parser } = collect()
    parser.push('data: {"x":1}')
    expect(events).toHaveLength(0)
    parser.end()
    expect(events).toEqual([{ event: 'message', data: { x: 1 } }])
  })
})

describe('streamMessage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('POSTs the message with the owner header and emits streamed events', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse(['event:start\ndata:{"userMessageId":"u1"}\n\nevent:tok', 'en\ndata:{"text":"Hello"}\n\n', 'event:done\ndata:{"messageId":"m1"}\n\n']),
    )
    vi.stubGlobal('fetch', fetchMock)
    const onEvent = vi.fn()

    await streamMessage('s1', 'hi there', { onEvent })

    const [url, opts] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/sessions/s1/messages')
    expect(opts.method).toBe('POST')
    expect(JSON.parse(opts.body)).toEqual({ content: 'hi there' })
    expect(opts.headers['X-Owner-Id']).toMatch(/^[0-9a-f-]{36}$/)
    expect(onEvent.mock.calls.map(([e]) => e.event)).toEqual(['start', 'token', 'done'])
    expect(onEvent.mock.calls[1][0].data).toEqual({ text: 'Hello' })
  })

  it('throws ApiError with the backend message on HTTP errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 404, error: 'Not Found', message: 'Session not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )
    const err = await streamMessage('s1', 'x', { onEvent: () => {} }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(404)
    expect(err.message).toBe('Session not found')
  })

  it('maps network failures to a friendly ApiError but lets AbortError through', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const err = await streamMessage('s1', 'x', { onEvent: () => {} }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)

    const abort = new DOMException('aborted', 'AbortError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort))
    await expect(streamMessage('s1', 'x', { onEvent: () => {} })).rejects.toBe(abort)
  })
})

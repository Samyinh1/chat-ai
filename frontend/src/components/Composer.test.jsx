import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Composer from './Composer.jsx'
import { MAX_MESSAGE_CHARS } from '../lib/constants.js'

describe('Composer', () => {
  it('sends trimmed text on Enter and clears the input', async () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)
    const box = screen.getByLabelText('Message')

    await userEvent.type(box, '  hello world  {Enter}')

    expect(onSend).toHaveBeenCalledWith('hello world')
    expect(box).toHaveValue('')
  })

  it('inserts a newline on Shift+Enter instead of sending', async () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)
    const box = screen.getByLabelText('Message')

    await userEvent.type(box, 'line1{Shift>}{Enter}{/Shift}line2')

    expect(onSend).not.toHaveBeenCalled()
    expect(box).toHaveValue('line1\nline2')
  })

  it('does not send blank messages', async () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)

    await userEvent.type(screen.getByLabelText('Message'), '   {Enter}')

    expect(onSend).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })

  it('blocks messages over the character limit and shows a warning', () => {
    const onSend = vi.fn()
    render(<Composer onSend={onSend} />)
    const box = screen.getByLabelText('Message')

    fireEvent.change(box, { target: { value: 'a'.repeat(MAX_MESSAGE_CHARS + 1) } })

    expect(screen.getByRole('alert')).toHaveTextContent(`exceeds ${MAX_MESSAGE_CHARS}`)
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('shows a Stop button while streaming and calls onStop', async () => {
    const onStop = vi.fn()
    render(<Composer onSend={vi.fn()} onStop={onStop} streaming />)

    expect(screen.getByLabelText('Message')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Send message' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Stop generating' }))
    expect(onStop).toHaveBeenCalledOnce()
  })
})

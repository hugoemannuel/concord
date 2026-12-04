import { fireEvent, render, screen } from '@testing-library/react-native'
import type { Message } from '../api/messages'
import { ReplyReference } from './ReplyReference'

const base: Message = { id: 'm2', author_id: 'eu', content: 'concordo', created_at: '2026-12-01T10:00:00Z' }
const reply_to = { id: 'm1', author_id: 'ana', author: { id: 'ana', username: 'ana', display_name: 'Ana' }, content: 'vamos jogar?' }

describe('ReplyReference', () => {
  it('mostra quem e o que foi respondido; tocar vai até a original', async () => {
    const onJump = jest.fn()
    await render(<ReplyReference message={{ ...base, reply_to_id: 'm1', reply_to }} onJump={onJump} />)
    expect(screen.getByText('@Ana')).toBeOnTheScreen()
    expect(screen.getByText('vamos jogar?')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Resposta a @Ana. Ir para a mensagem original'))
    expect(onJump).toHaveBeenCalledWith('m1')
  })

  it('original só com GIF (carregada): a prévia diz GIF', async () => {
    const original = { ...base, id: 'm1', content: '', gif_url: 'https://x/g.gif' }
    await render(<ReplyReference message={{ ...base, reply_to_id: 'm1', reply_to: { ...reply_to, content: '' } }} original={original} onJump={jest.fn()} />)
    expect(screen.getByText('GIF')).toBeOnTheScreen()
  })

  it('original excluída', async () => {
    await render(<ReplyReference message={{ ...base, reply_to_id: 'm1', reply_to: null }} onJump={jest.fn()} />)
    expect(screen.getByText('Mensagem original foi excluída')).toBeOnTheScreen()
  })

  it('mensagem que não é resposta não mostra nada', async () => {
    await render(<ReplyReference message={base} onJump={jest.fn()} />)
    expect(screen.queryByText(/@/)).toBeNull()
  })
})

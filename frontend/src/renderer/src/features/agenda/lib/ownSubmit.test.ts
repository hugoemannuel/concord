import { expect, it, vi } from 'vitest'
import { ownSubmit } from './ownSubmit'

it('não recarrega a página nem envia o formulário de fora (o campo de mensagem)', () => {
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() }
  ownSubmit(event)
  expect(event.preventDefault).toHaveBeenCalled()
  expect(event.stopPropagation).toHaveBeenCalled()
})

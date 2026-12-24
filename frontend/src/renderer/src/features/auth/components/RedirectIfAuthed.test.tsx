import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const auth = vi.hoisted(() => ({ accessToken: null as string | null }))
vi.mock('../store/authStore', () => ({
  useAuthStore: (sel: (s: typeof auth) => unknown) => sel(auth)
}))
vi.mock('react-router-dom', async (original) => ({
  ...(await original<typeof import('react-router-dom')>()),
  Navigate: ({ to }: { to: string }) => <i>{to}</i>
}))

import RedirectIfAuthed from './RedirectIfAuthed'

const at = (search: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/login${search}`]}>
      <RedirectIfAuthed>
        <b>login</b>
      </RedirectIfAuthed>
    </MemoryRouter>
  )

beforeEach(() => {
  auth.accessToken = 'a'
})

describe('RedirectIfAuthed', () => {
  it('sem sessão mostra a tela', () => {
    auth.accessToken = null
    expect(at('?voltar=%2Fautorizar%3Fclient_id%3Dabc')).toBe('<b>login</b>')
  })

  it('com sessão volta para o pedido do programa', () => {
    expect(at('?voltar=%2Fautorizar%3Fclient_id%3Dabc')).toBe('<i>/autorizar?client_id=abc</i>')
  })

  it('com sessão e sem pedido (ou com destino de fora) vai para o início', () => {
    expect(at('')).toBe('<i>/</i>')
    expect(at('?voltar=https%3A%2F%2Fevil.com')).toBe('<i>/</i>')
    expect(at('?voltar=%2F%2Fevil.com')).toBe('<i>/</i>')
  })
})

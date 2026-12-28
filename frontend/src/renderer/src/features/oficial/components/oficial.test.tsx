import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}))
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/answerIntro', () => ({ answerIntro: vi.fn() }))
vi.mock('../lib/openOfficial', () => ({ openOfficial: vi.fn() }))

import type { OfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from '../store/officialServerStore'
import OfficialArrival from './OfficialArrival'
import OfficialServerButton, { OfficialServerButtonView } from './OfficialServerButton'

const official: OfficialServer = {
  server_id: 's1',
  name: 'Salinha Oficial',
  icon_url: null,
  member_count: 1234,
  level: 3,
  is_member: true,
  intro_pending: true
}
const arrive = (server: { id: string; official?: boolean }): string =>
  renderToStaticMarkup(
    <OfficialArrival server={server}>
      <p>boas-vindas</p>
    </OfficialArrival>
  )

beforeEach(() => useOfficialServerStore.getState().reset())

describe('OfficialArrival', () => {
  it('na primeira vez, a janela vem no lugar das boas-vindas', () => {
    useOfficialServerStore.setState({ server: official, checked: true })
    const html = arrive({ id: 's1', official: true })
    expect(html).toContain('Este é o servidor oficial da Salinha')
    expect(html).toContain('Continuar no servidor')
    expect(html).toContain('Sair do servidor')
    expect(html).toContain('1.234 pessoas')
    expect(html).not.toContain('boas-vindas')
  })

  it('enquanto não sabe, segura as boas-vindas para as duas não piscarem', () => {
    expect(arrive({ id: 's1', official: true })).toBe('')
  })

  it('quem já respondeu, ou ficou sem resposta do servidor, segue para as boas-vindas', () => {
    useOfficialServerStore.setState({ server: { ...official, intro_pending: false }, checked: true })
    expect(arrive({ id: 's1', official: true })).toContain('boas-vindas')
    useOfficialServerStore.setState({ server: null, checked: true })
    expect(arrive({ id: 's1', official: true })).toContain('boas-vindas')
  })

  it('nos outros servidores nada muda, mesmo com a janela pendente', () => {
    useOfficialServerStore.setState({ server: official, checked: true })
    expect(arrive({ id: 's2' })).toBe('<p>boas-vindas</p>')
  })
})

describe('OfficialServerButton', () => {
  it('sem servidor oficial, não aparece', () => {
    expect(renderToStaticMarkup(<OfficialServerButton />)).toBe('')
  })

  it('diz o que faz: entrar para quem saiu, abrir para quem está nele', () => {
    const show = (is_member: boolean): string =>
      renderToStaticMarkup(<OfficialServerButtonView server={{ ...official, is_member }} busy={false} onClick={() => {}} />)
    expect(show(false)).toContain('aria-label="Entrar em Salinha Oficial"')
    expect(show(true)).toContain('aria-label="Abrir Salinha Oficial"')
  })
})

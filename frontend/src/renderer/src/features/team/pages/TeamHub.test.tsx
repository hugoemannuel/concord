import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const h = vi.hoisted(() => ({ canManage: true, loaded: true }))

vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel({ canManage: h.canManage, loaded: h.loaded })
}))

import TeamHub, { TeamHubView } from './TeamHub'

const page = (): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/time']}>
      <Routes>
        <Route path="/time" element={<TeamHub />} />
      </Routes>
    </MemoryRouter>
  )

describe('TeamHubView', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <TeamHubView reportsStat="2 em aberto" pluginsStat="3 esperando" botsStat="1 esperando" />
    </MemoryRouter>
  )

  it('mostra os cards do time, cada um levando à sua tela', () => {
    expect(html).toContain('Painel do time')
    expect(html).toContain('href="/admin"')
    expect(html).toContain('Denúncias')
    expect(html).toContain('href="/time/denuncias"')
    expect(html).toContain('Plugins')
    expect(html).toContain('href="/time/plugins"')
    expect(html).toContain('href="/time/bots"')
    expect(html).toContain('1 esperando')
    expect(html).toContain('Observabilidade')
    expect(html).toContain('href="/observabilidade"')
    expect(html.match(/<a /g)).toHaveLength(5)
  })

  it('o card de denúncias mostra quantas estão em aberto', () => {
    expect(html).toContain('2 em aberto')
    expect(html).toContain('1 esperando')
  })
})

describe('TeamHub', () => {
  beforeEach(() => {
    h.canManage = true
    h.loaded = true
  })

  it('o time vê a área', () => {
    expect(page()).toContain('Área do time')
  })

  it('quem não é do time não vê nada dela', () => {
    h.canManage = false
    expect(page()).toBe('')
  })

  it('enquanto não sabe se é do time, não mostra nem redireciona', () => {
    h.canManage = false
    h.loaded = false
    expect(page()).toBe('')
  })
})

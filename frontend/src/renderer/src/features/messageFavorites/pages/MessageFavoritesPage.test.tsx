import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('../components/FavoritesPanel', () => ({ default: () => <p>painel-favoritas</p> }))
vi.mock('../../agenda/components/RemindersPanel', () => ({ default: () => <p>painel-lembretes</p> }))
vi.mock('../../agenda/components/ScheduledPanel', () => ({ default: () => <p>painel-agendadas</p> }))

import MessageFavoritesPage from './MessageFavoritesPage'

const page = (path: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="favoritas/:aba?" element={<MessageFavoritesPage />} />
      </Routes>
    </MemoryRouter>
  )

describe('MessageFavoritesPage', () => {
  it.each([
    ['/favoritas', 'painel-favoritas'],
    ['/favoritas/lembretes', 'painel-lembretes'],
    ['/favoritas/agendadas', 'painel-agendadas'],
    ['/favoritas/nao-existe', 'painel-favoritas']
  ])('%s abre a aba certa', (path, panel) => {
    const html = page(path)
    expect(html).toContain(panel)
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
  })
})

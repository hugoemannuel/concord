import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { SalinhasEmJogoAnnouncementContent } from './SalinhasEmJogoAnnouncement'

vi.mock('../../seasonal/components/NatalAnnouncement', () => ({ default: () => null }))

describe('anúncio do Salinhas em Jogo', () => {
  const html = renderToStaticMarkup(<SalinhasEmJogoAnnouncementContent titleId="t" onClose={() => {}} onOpen={() => {}} />)

  it('tem os textos aprovados', () => {
    expect(html).toContain('Chegou o Salinhas em Jogo')
    expect(html).toContain('Já vem ativado em todos os servidores.')
    expect(html).toContain('Configurações do servidor › Salinhas em Jogo')
    expect(html).toContain('Ver as partidas')
    expect(html).toContain('Entendi')
  })

  it('entra no fim da lista de anúncios, com id próprio', () => {
    expect(ANNOUNCEMENTS[ANNOUNCEMENTS.length - 1].id).toBe('salinhas-em-jogo')
  })
})

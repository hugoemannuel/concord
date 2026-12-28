import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { SalinhasEmJogoAnnouncementContent } from './SalinhasEmJogoAnnouncement'

vi.mock('../../seasonal/components/NatalAnnouncement', () => ({ default: () => null }))

describe('anúncio do Salinhas em Jogo', () => {
  const html = renderToStaticMarkup(
    <SalinhasEmJogoAnnouncementContent
      titleId="t"
      onClose={() => {}}
      onOpen={() => {}}
      onPublish={() => {}}
    />
  )

  it('tem os textos aprovados', () => {
    expect(html).toContain('Salinhas em Jogo: jogue contra outros servidores')
    expect(html).toContain('Publique pelo menu do servidor')
    expect(html).toContain('Nas partidas entre servidores, o Salinha Bot marca @all.')
    expect(html).toContain('Nas vagas internas, o cartão aparece sem marcar todo mundo.')
    expect(html).toContain('Quem gerencia aceita')
    expect(html).toContain('Dez minutos antes chega o aviso.')
    expect(html).toContain('Seu servidor já participa.')
    expect(html).toContain('Agora não')
    expect(html).toContain('Publicar minha primeira partida')
  })

  it('o v2 está na lista com id novo (sai de novo para quem viu o v1)', () => {
    expect(ANNOUNCEMENTS.some((a) => a.id === 'salinhas-em-jogo-v2')).toBe(true)
    expect(ANNOUNCEMENTS.some((a) => a.id === 'salinhas-em-jogo')).toBe(false)
  })
})

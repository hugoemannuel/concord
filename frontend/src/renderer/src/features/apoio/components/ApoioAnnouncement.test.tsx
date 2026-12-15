import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ApoioAnnouncementContent } from './ApoioAnnouncement'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'

const noop = (): void => {}
const render = (endsAt: string | null): string =>
  renderToStaticMarkup(<ApoioAnnouncementContent titleId="t" endsAt={endsAt} onClose={noop} onSupport={noop} />)

describe('ApoioAnnouncementContent', () => {
  it('mostra os textos aprovados, o pódio numerado e os dois botões', () => {
    const html = render(null)
    expect(html).toContain('Novidade')
    expect(html).toContain('Um coração que nunca mais vai existir')
    expect(html).toContain('Quem paga a conta do servidor até hoje somos nós. Agora você pode segurar essa com a gente.')
    expect(html).toContain('Os 10 que mais apoiarem até o fim da campanha ganham a badge Coração da Salinha com o número da posição em que terminaram.')
    expect(html).toContain('Pix na hora, a partir de R$ 2')
    expect(html).toContain('Ninguém vê quanto você deu, só a posição no top 10')
    expect(html).toContain('Quer apoiar sem aparecer? Desligue &quot;Aparecer nos ranks&quot; em Privacidade')
    expect(html).toContain('Mítica · edição única · do 1º ao 10º')
    expect(html).toContain('data-medal="1"')
    expect(html).toContain('Agora não')
    expect(html).toContain('Quero apoiar')
  })

  it('com a data do fim, mostra quantos dias faltam', () => {
    const inFiveDays = new Date(Date.now() + 4.5 * 24 * 3600 * 1000).toISOString()
    expect(render(inFiveDays)).toContain('Fecha em 5 dias')
  })
})

describe('registro', () => {
  it('o anúncio do apoio só vale com a campanha aberta', () => {
    const a = ANNOUNCEMENTS.find((x) => x.id === 'campanha-apoio-coracao')
    expect(a?.available?.({ apoioOpen: false, natalOn: false })).toBe(false)
    expect(a?.available?.({ apoioOpen: true, natalOn: false })).toBe(true)
  })
})

import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { nextAnnouncement } from '../../announcements/lib/nextAnnouncement'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { NATAL_ANNOUNCEMENT_ID, natalChoices } from '../lib/natalAnnouncement'
import { NatalAnnouncementContent } from './NatalAnnouncement'

describe('modal de novidade do tema de Natal', () => {
  it('traz os textos aprovados e as duas escolhas', () => {
    const html = renderToStaticMarkup(<NatalAnnouncementContent titleId="t" onKeep={() => {}} onDisable={() => {}} />)
    expect(html).toContain('Novidade')
    expect(html).toContain('A Salinha entrou no clima de Natal')
    expect(html).toContain(
      'Ligamos o tema de Natal para todo mundo: fundo de inverno, neve, pisca-pisca e sons natalinos.'
    )
    expect(html).toContain(
      'O tema que você usava continua guardado. Se desabilitar, você volta na hora para ele, do jeito que estava. O tema natalino fica até 5 de janeiro e depois sai sozinho.'
    )
    expect(html).toContain('Configurações › Aparência')
    expect(html.match(/<button\b/g)).toHaveLength(2)
    expect(html).toContain('Desabilitar')
    expect(html).toContain('Manter tema natalino')
    expect(html).toContain('id="t"')
  })

  it('a arte é decoração: não entra na leitura de tela', () => {
    const html = renderToStaticMarkup(<NatalAnnouncementContent titleId="t" onKeep={() => {}} onDisable={() => {}} />)
    expect(html).toMatch(/<img[^>]*alt=""/)
  })

  it('"Manter" só fecha; "Desabilitar" desliga a camada e fecha', () => {
    const onClose = vi.fn()
    const dismiss = vi.fn()
    const choices = natalChoices(onClose, dismiss)
    choices.onKeep()
    expect(dismiss).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
    choices.onDisable()
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('o anúncio do Natal na fila de novidades', () => {
  it('é o primeiro da fila enquanto a camada está ligada', () => {
    expect(nextAnnouncement(ANNOUNCEMENTS, [], { apoioOpen: false, natalOn: true })?.id).toBe(NATAL_ANNOUNCEMENT_ID)
    expect(NATAL_ANNOUNCEMENT_ID).toBe('tema-natal-2026')
  })

  it('com a camada desligada (fora da temporada, ou a pessoa já trocou de tema) não aparece', () => {
    expect(nextAnnouncement(ANNOUNCEMENTS, [], { apoioOpen: false, natalOn: false })?.id).not.toBe(NATAL_ANNOUNCEMENT_ID)
  })

  it('visto uma vez, não volta', () => {
    const next = nextAnnouncement(ANNOUNCEMENTS, [NATAL_ANNOUNCEMENT_ID], { apoioOpen: false, natalOn: true })
    expect(next?.id).not.toBe(NATAL_ANNOUNCEMENT_ID)
  })
})

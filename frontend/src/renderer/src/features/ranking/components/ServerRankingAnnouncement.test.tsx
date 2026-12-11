import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ServerRankingAnnouncementContent } from './ServerRankingAnnouncement'

describe('anúncio do rank de servidores', () => {
  const html = renderToStaticMarkup(<ServerRankingAnnouncementContent titleId="t" onClose={() => {}} onOpen={() => {}} />)

  it('tem os textos aprovados', () => {
    expect(html).toContain('Novidade')
    expect(html).toContain('Chegou o rank global de servidores')
    expect(html).toContain(
      'Agora os servidores da Salinha também têm um placar. A posição vem do nível do servidor, que sobe com a atividade dos membros: mensagens, calls, lives e gente nova.'
    )
    expect(html).toContain('Já vem ativado em todos os servidores, com nome e ícone visíveis.')
    expect(html).toContain('Administra um servidor e prefere esconder? É só desativar nas configurações dele.')
    expect(html).toContain('Servidor oculto')
    expect(html).toContain('Configurações do servidor › Rank global')
  })

  it('só os botões Ver o rank e Entendi (sem abrir configurações)', () => {
    expect(html).toContain('Ver o rank')
    expect(html).toContain('Entendi')
    expect(html).not.toContain('Abrir configurações')
  })

  it('botões empilham no celular e ficam lado a lado a partir de sm', () => {
    expect(html).toContain('flex-col-reverse')
    expect(html).toContain('sm:flex-row')
  })
})

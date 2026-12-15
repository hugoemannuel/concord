import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ComunicadoDraftState } from '../../hooks/envios/useComunicadoDraft'
import type { ComunicadoDraft } from '../../lib/envios/comunicado'
import ComunicadoComposer from './ComunicadoComposer'

const noop = (): void => {}
const state = (over: Partial<ComunicadoDraft> = {}): ComunicadoDraftState => ({
  draft: { text: '', testedText: null, audience: 'all', picked: [], ...over },
  setText: noop,
  setAudience: noop,
  pick: noop,
  unpick: noop,
  markTested: noop
})
const search = { query: '', setQuery: noop, results: [], loading: false }

const render = (over: Partial<ComunicadoDraft> = {}, sendingElsewhere = false): string =>
  renderToStaticMarkup(
    <ComunicadoComposer
      draft={state(over)}
      search={search}
      accounts={142}
      busy={null}
      sendingElsewhere={sendingElsewhere}
      onTest={noop}
      onSend={noop}
    />
  )

const sendButton = (html: string): string => html.match(/<button[^>]*>(?:(?!<\/button>).)*Mandar para (todas|1 pessoa|\d)/)?.[0] ?? ''

describe('ComunicadoComposer', () => {
  it('sem teste, o envio de verdade fica travado e diz por quê', () => {
    const html = render({ text: 'Oi' })
    expect(sendButton(html)).toMatch(/ disabled=""/)
    expect(html).toContain('Mande só para você antes de enviar.')
    expect(html).toContain('Mandar para todas as contas (142)')
  })

  it('depois do teste do mesmo texto, libera', () => {
    const html = render({ text: 'Oi', testedText: 'Oi' })
    expect(sendButton(html)).toContain('<button')
    expect(sendButton(html)).not.toMatch(/ disabled=""/)
    expect(html).toContain('Chegou na sua DM')
  })

  it('mudou o texto depois do teste: trava de novo e avisa', () => {
    const html = render({ text: 'Oi!', testedText: 'Oi' })
    expect(sendButton(html)).toMatch(/ disabled=""/)
    expect(html).toContain('Você mudou o texto depois do teste')
  })

  it('outro envio em andamento trava os dois botões', () => {
    const html = render({ text: 'Oi', testedText: 'Oi' }, true)
    expect(html).toContain('Tem um envio em andamento. Espere terminar.')
    expect(sendButton(html)).toMatch(/ disabled=""/)
  })

  it('para algumas pessoas, mostra a busca', () => {
    const html = render({ text: 'Oi', testedText: 'Oi', audience: 'list' })
    expect(html).toContain('Buscar pessoa')
    expect(html).toContain('Escolha pelo menos uma pessoa.')
  })
})

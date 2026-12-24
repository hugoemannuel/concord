import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { testHosted, testPlugin } from '../lib/pluginFixture'
import type { PanelState } from '../lib/panelState'
import { PluginPanelBody } from './PluginPanel'

const noop = (): void => {}
const session = { createHost: () => ({}) as never, subscribe: () => noop }

function body(status: PanelState['status'], plugin = testPlugin()): string {
  return renderToStaticMarkup(
    <PluginPanelBody plugin={plugin} session={session} state={{ attempt: 0, status }} onLoad={noop} onLeft={noop} onRetry={noop} />
  )
}

describe('PluginPanelBody', () => {
  it('iframe isolado: sandbox, src, referrerpolicy e sem allow', () => {
    const html = body('loading')
    expect(html).toContain(
      'sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"'
    )
    expect(html).toContain('src="https://placar.test/painel"')
    expect(html).toMatch(/referrerpolicy="no-referrer"/i)
    expect(html).toContain('title="Placar"')
    expect(html).not.toContain(' allow=')
  })

  it('guardado na Salinha: abre a moldura do servidor, que não leva a janela do app', () => {
    const html = body('loading', testHosted())
    expect(html).toContain('/plugin-pages/a?v=1"')
    expect(html).not.toContain('top-navigation')
    // Só a moldura, que é nossa, tem origem; a página de fora nunca.
    expect(html).toContain('allow-same-origin')
    expect(body('loading')).not.toContain('allow-same-origin')
  })

  it('a página foi para outro endereço: o iframe sai e a pessoa decide', () => {
    const html = body('left', testHosted())
    expect(html).not.toContain('<iframe')
    expect(html).toContain('O plugin tentou abrir outra página no lugar dele.')
    expect(html).toContain('Abrir de novo')
  })

  it('mostra a linha de autoria', () => {
    expect(body('loading')).toContain('Plugin de @mugis · conteúdo de fora da Salinha')
  })

  it('sem falha não mostra o erro', () => {
    expect(body('loading')).not.toContain('Não deu para abrir este plugin agora.')
  })

  it('falhou: mensagem e botão Tentar de novo', () => {
    const html = body('failed')
    expect(html).toContain('Não deu para abrir este plugin agora.')
    expect(html).toContain('Tentar de novo')
  })

  it('falhou: o aviso é anunciado (role="alert")', () => {
    expect(body('failed')).toMatch(/role="alert"[^>]*>\s*<p[^>]*>Não deu para abrir este plugin agora\./)
    expect(body('loading')).not.toContain('role="alert"')
  })
})

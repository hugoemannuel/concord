import { describe, expect, it, vi } from 'vitest'
import { listingView } from './listing'
import { DEFAULT_PANEL_SIZE, resizePanel } from './panelSize'
import { effectivePermissions, mayOpen, missingPermissions, needsConsent, PERMISSION_INFO, PLUGIN_PERMISSIONS } from './permissions'
import { pluginErrorText } from './pluginErrors'
import { testHosted, testPlugin } from './pluginFixture'
import { apiUrl, hostedFrame, pluginFrame } from './pluginFrame'
import { linkClickOf, pluginIdFromClick, pluginLink } from './pluginLink'
import { isUnverified, pluginStatus, savedMessage } from './pluginStatus'
import { reviewActions } from './reviewActions'
import { ApiError } from '../../../shared/api/client'

const ID = '0b0f5f0c-7f3c-4c7d-9b0a-0123456789ab'

describe('permissões', () => {
  it('toda permissão tem título e explicação', () => {
    expect(Object.keys(PERMISSION_INFO)).toEqual([...PLUGIN_PERMISSIONS])
  })

  it('só vale o que a ficha pede e a pessoa aceitou', () => {
    const p = testHosted({ permissions: ['contexto', 'armazenamento'], granted: ['contexto', 'internet'] })
    expect(effectivePermissions(p)).toEqual(['contexto'])
    expect(missingPermissions(p)).toEqual(['armazenamento'])
  })

  it('abrir só pergunta se falta aceitar algo', async () => {
    const ask = vi.fn(async () => false)
    expect(await mayOpen(testHosted({ permissions: ['contexto'], granted: ['contexto'] }), ask)).toBe(true)
    expect(ask).not.toHaveBeenCalled()
    expect(await mayOpen(testHosted({ permissions: ['contexto'] }), ask)).toBe(false)
  })

  it.each([
    ['por URL, sem permissão, desligado', testPlugin({ enabled: false }), false],
    ['guardado na Salinha, desligado', testHosted({ enabled: false }), true],
    ['guardado na Salinha, já aceito', testHosted({ permissions: ['contexto'], granted: ['contexto'] }), false],
    ['versão nova pede mais', testHosted({ permissions: ['contexto', 'avisos'], granted: ['contexto'] }), true]
  ])('pergunta antes? %s', (_, p, expected) => expect(needsConsent(p)).toBe(expected))
})

describe('iframe', () => {
  it('página de fora sem origem; a moldura com a do servidor; nenhuma leva a janela do app', () => {
    expect(pluginFrame(testPlugin())).toMatchObject({ origin: 'null', sandbox: expect.not.stringContaining('same-origin') })
    expect(pluginFrame(testHosted()).origin).toMatch(/^https?:\/\//)
    for (const p of [testPlugin(), testHosted()]) expect(pluginFrame(p).sandbox).not.toContain('top-navigation')
  })

  it('a prévia e a página do servidor saem da API em uso', () => {
    expect(apiUrl('/api/plugin-pages/x')).toMatch(/\/api\/plugin-pages\/x$/)
    expect(hostedFrame('/api/plugin-pages/preview?token=t').src).toMatch(/\/api\/plugin-pages\/preview\?token=t$/)
  })
})

describe('tamanho do painel', () => {
  it('muda só o que foi pedido e fica dentro do limite', () => {
    expect(resizePanel(DEFAULT_PANEL_SIZE, { altura: 300 })).toEqual({ width: 360, height: 300 })
    expect(resizePanel(DEFAULT_PANEL_SIZE, { largura: 5000, altura: 1 })).toEqual({ width: 720, height: 200 })
  })
})

describe('link do plugin', () => {
  const click = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false }
  const idOf = (href: string | null, over = {}): string | null =>
    pluginIdFromClick({ ...click, href, ...over }, ['https://meu.test'])

  it('vai e volta', () => {
    expect(idOf(pluginLink(ID, 'https://meu.test'))).toBe(ID)
    expect(idOf(pluginLink(ID))).toBe(ID)
  })

  it('lê o clique dentro ou fora de um link', () => {
    const event = (target: unknown): MouseEvent => ({ ...click, target }) as unknown as MouseEvent
    expect(linkClickOf(event({ closest: () => ({ href: 'https://x.test/' }) })).href).toBe('https://x.test/')
    expect(linkClickOf(event({ closest: () => null })).href).toBeNull()
    expect(linkClickOf(event(null)).href).toBeNull()
  })

  it.each([
    ['de outro site', `https://outro.test/plugins/${ID}`],
    ['com usuário na frente', `https://a:b@meu.test/plugins/${ID}`],
    ['que não é um id', 'https://meu.test/plugins/placar/'],
    ['de outra tela', `https://meu.test/convite/${ID}`],
    ['sem endereço', null],
    ['torto', 'nada']
  ])('não pega link %s', (_, href) => expect(idOf(href)).toBeNull())

  it('Ctrl+clique e botão do meio ficam com o navegador', () => {
    const href = pluginLink(ID)
    expect(idOf(href, { ctrlKey: true })).toBeNull()
    expect(idOf(href, { button: 1 })).toBeNull()
  })
})

describe('estado para o autor', () => {
  it('selo de cada estado', () => {
    expect(pluginStatus(testHosted()).label).toBe('Só você')
    expect(pluginStatus(testHosted({ link_enabled: true })).label).toBe('Com link')
    expect(pluginStatus(testHosted({ status: 'removed', link_enabled: true }))).toEqual({ label: 'Tirado do ar', tone: 'danger' })
    expect(pluginStatus(testHosted({ status: 'novo' as never })).label).toBe('Só você')
  })

  it('não verificado: só os guardados na Salinha sem aprovação', () => {
    expect([testPlugin(), testHosted(), testHosted({ status: 'approved' })].map(isUnverified)).toEqual([false, true, false])
  })

  it('salvar diz se a versão já vale', () => {
    expect(savedMessage({ version: 2, live_version: 2 })).toBe('Versão 2 salva.')
    expect(savedMessage({ version: 3, live_version: 2 })).toContain('continua na 2 até o time aprovar')
  })

  it.each([
    [testHosted(), 'request'],
    [testHosted({ status: 'pending', review_version: 1 }), 'cancel'],
    [testHosted({ status: 'approved' }), null],
    [testHosted({ status: 'approved', version: 2 }), 'request'],
    [testHosted({ status: 'approved', version: 2, review_version: 2 }), 'cancel']
  ])('vitrine: o que dá para fazer', (p, action) => expect(listingView(p).action).toBe(action))
})

describe('decisões do time', () => {
  const ids = (p: Parameters<typeof reviewActions>[0]): string[] => reviewActions(p).map((a) => a.id)

  it('por estado', () => {
    expect(ids(testHosted())).toEqual(['remove'])
    expect(ids(testHosted({ status: 'pending', review_version: 1 }))).toEqual(['approve', 'reject', 'remove'])
    expect(ids(testPlugin({ status: 'pending' }))).toEqual(['approve', 'reject', 'remove'])
    expect(ids(testHosted({ status: 'approved' }))).toEqual(['reject', 'remove'])
    expect(ids(testHosted({ status: 'removed' }))).toEqual(['restore'])
  })

  it('aprovar leva a versão que o time abriu', () => {
    expect(reviewActions(testHosted({ status: 'approved', version: 4, review_version: 4 }))[0].decision).toEqual({
      status: 'approved',
      version: 4
    })
  })

  it('voltar ao ar: o de URL volta aprovado, o guardado volta rascunho', () => {
    expect(reviewActions(testPlugin({ status: 'removed' }))[0].decision.status).toBe('approved')
    expect(reviewActions(testHosted({ status: 'removed' }))[0].decision.status).toBe('draft')
  })
})

describe('pluginErrorText', () => {
  it('texto do app por código, limite e genérico; nunca o do backend', () => {
    expect(pluginErrorText(new ApiError(409, 'cru', 'plugin_limit'))).toContain('10 plugins')
    expect(pluginErrorText(new ApiError(429, 'cru'))).toBe('Muitos pedidos seguidos. Espere um pouco.')
    expect(pluginErrorText(new ApiError(403, 'cru', 'missing_permission'))).toBe('Você não tem permissão para isso.')
    expect(pluginErrorText(new Error('cru'))).toBe('Não foi possível concluir a ação.')
    expect(pluginErrorText(null)).toBe('Não foi possível concluir a ação.')
  })
})

import { ApiError } from '../../../shared/api/client'
import { colors } from '../../../shared/theme/tokens'
import type { ServerPlugin } from '../api/plugins'
import { readPluginTheme } from './bridge/theme'
import { listingView } from './listing'
import { findOpenPlugin } from './openPlugin'
import { initialPanelState, panelReducer } from './panelState'
import { effectivePermissions, mayOpen, missingPermissions, needsConsent, PERMISSION_INFO, PLUGIN_PERMISSIONS } from './permissions'
import { pluginErrorText } from './pluginErrors'
import { testHosted, testPlugin } from './pluginFixture'
import { pluginFrame } from './pluginFrame'
import { pluginIcon } from './pluginIcon'
import { parsePluginId, pluginIdFromLink, pluginLink } from './pluginLink'
import { isUnverified, pluginStatus } from './pluginStatus'
import { reviewActions } from './reviewActions'
import { versionText, versionToSee } from './versionText'

const ID = '0b0f5f0c-7f3c-4c7d-9b0a-0123456789ab'
const SERVER = 'https://meu.test/api'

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
    const ask = jest.fn(async () => false)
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
  it('página de fora sem origem; a moldura presa ao servidor; nenhuma leva a janela do app', () => {
    expect(pluginFrame(testPlugin())).toMatchObject({ origin: 'null', frameSrc: 'https:', sandbox: expect.not.stringContaining('same-origin') })
    const hosted = pluginFrame(testHosted())
    expect(hosted.src).toMatch(/^https?:\/\/[^/]+\/api\/plugin-pages\/a\?v=1$/)
    expect(hosted.src.startsWith(`${hosted.origin}/`)).toBe(true)
    expect(hosted.frameSrc).toBe(hosted.origin)
    for (const p of [testPlugin(), testHosted()]) expect(pluginFrame(p).sandbox).not.toMatch(/top-navigation|downloads|modals/)
  })

  it('o tema leva só as cores do app', () => {
    const { modo, cores } = readPluginTheme()
    expect(modo).toBe('escuro')
    expect(cores).toMatchObject({ fundo: colors.bgPrimary, 'texto-fraco': colors.textMuted, 'destaque-texto': colors.white })
    expect(Object.values(cores).every(Boolean)).toBe(true)
  })
})

describe('link do plugin', () => {
  it('vai e volta', () => {
    expect(pluginIdFromLink(pluginLink(ID), SERVER)).toBe(ID)
    expect(pluginIdFromLink(`https://meu.test/plugins/${ID.toUpperCase()}/`, SERVER)).toBe(ID)
    expect(parsePluginId(ID.toUpperCase())).toBe(ID)
    expect(parsePluginId('aberto')).toBeNull()
  })

  it.each([
    ['de outro site', `https://outro.test/plugins/${ID}`],
    ['com usuário na frente', `https://a:b@meu.test/plugins/${ID}`],
    ['que não é um id', 'https://meu.test/plugins/placar/'],
    ['de outra tela', `https://meu.test/convite/${ID}`],
    ['torto', 'nada']
  ])('não pega link %s', (_, href) => expect(pluginIdFromLink(href, SERVER)).toBeNull())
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

  it.each([
    [testHosted(), 'request'],
    [testHosted({ status: 'pending', review_version: 1 }), 'cancel'],
    [testHosted({ status: 'approved' }), null],
    [testHosted({ status: 'approved', version: 2 }), 'request'],
    [testHosted({ status: 'approved', version: 2, review_version: 2 }), 'cancel']
  ])('vitrine: o que dá para fazer', (p, action) => expect(listingView(p).action).toBe(action))
})

describe('versão que o time olha', () => {
  it('a versão a olhar é a que espera decisão', () => {
    const waiting = testHosted({ status: 'approved', version: 4, live_version: 2, review_version: 3 })
    expect(versionToSee(waiting)).toBe(3)
    expect(versionText(waiting)).toBe('Versão 3 quer entrar no lugar da 2, que está na vitrine.')
    expect(versionText(testHosted({ version: 5 }))).toBe('Versão 5.')
    expect(versionText(testPlugin())).toBe('Página de fora: https://placar.test/painel')
  })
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
    expect(reviewActions(testHosted({ status: 'approved', version: 4, review_version: 4 }))[0].decision).toEqual({ status: 'approved', version: 4 })
  })

  it('voltar ao ar: o de URL volta aprovado, o guardado volta rascunho', () => {
    expect(reviewActions(testPlugin({ status: 'removed' }))[0].decision.status).toBe('approved')
    expect(reviewActions(testHosted({ status: 'removed' }))[0].decision.status).toBe('draft')
  })
})

describe('plugin aberto', () => {
  const open = { place: { serverId: 's1', channelId: 'c1', channelName: 'geral' }, pluginId: 'a' }

  it('vale só enquanto está instalado e ligado naquele servidor', () => {
    expect(findOpenPlugin(open, { s1: [testPlugin()] })?.id).toBe('a')
    const others: Record<string, ServerPlugin[]>[] = [{}, { s1: [] }, { s1: [testPlugin({ enabled: false })] }, { s2: [testPlugin()] }]
    for (const byServer of others) expect(findOpenPlugin(open, byServer)).toBeUndefined()
    expect(findOpenPlugin(null, { s1: [testPlugin()] })).toBeUndefined()
  })

  it('o Android encerrou a página, já aberta: vira o aviso, e "Tentar de novo" remonta', () => {
    const crashed = panelReducer({ ...initialPanelState, status: 'loaded' }, 'crashed')
    expect(crashed.status).toBe('failed')
    expect(panelReducer(crashed, 'retry')).toEqual({ attempt: 1, status: 'loading' })
  })
})

it('ícone fora da lista cai no quebra-cabeça', () => {
  expect(pluginIcon('dado')).toBe('dice')
  expect(pluginIcon('foguete' as never)).toBe('extension-puzzle')
  expect(pluginIcon(undefined)).toBe('extension-puzzle')
})

it('pluginErrorText: texto do app por código, limite e genérico; nunca o do servidor', () => {
  expect(pluginErrorText(new ApiError(409, 'cru', 'plugin_limit'))).toContain('10 plugins')
  expect(pluginErrorText(new ApiError(409, 'cru', 'version_changed'))).toContain('Abra a nova antes de decidir')
  expect(pluginErrorText(new ApiError(429, 'cru'))).toBe('Muitos pedidos seguidos. Espere um pouco.')
  expect(pluginErrorText(new ApiError(403, 'cru', 'missing_permission'))).toBe('Você não tem permissão para isso.')
  expect(pluginErrorText(new Error('cru'))).toBe('Não foi possível concluir a ação.')
  expect(pluginErrorText(null)).toBe('Não foi possível concluir a ação.')
})

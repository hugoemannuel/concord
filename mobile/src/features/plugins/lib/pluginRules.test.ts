import { ApiError } from '../../../shared/api/client'
import { pluginErrorText } from './pluginErrors'
import { testHosted, testPlugin } from './pluginFixture'
import { pluginStatus } from './pluginStatus'
import { reviewActions } from './reviewActions'
import { versionText, versionToSee } from './versionText'

describe('estado para o time', () => {
  it('selo de cada estado', () => {
    expect(pluginStatus(testHosted()).label).toBe('Só você')
    expect(pluginStatus(testHosted({ link_enabled: true })).label).toBe('Com link')
    expect(pluginStatus(testHosted({ status: 'removed', link_enabled: true }))).toEqual({ label: 'Tirado do ar', tone: 'danger' })
    expect(pluginStatus(testHosted({ status: 'novo' as never })).label).toBe('Só você')
  })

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

describe('pluginErrorText', () => {
  it('texto do app por código, limite e genérico; nunca o do backend', () => {
    expect(pluginErrorText(new ApiError(409, 'cru', 'version_changed'))).toContain('Abra a nova antes de decidir')
    expect(pluginErrorText(new ApiError(429, 'cru'))).toBe('Muitos pedidos seguidos. Espere um pouco.')
    expect(pluginErrorText(new Error('cru'))).toBe('Não foi possível concluir a ação.')
    expect(pluginErrorText(null)).toBe('Não foi possível concluir a ação.')
  })
})

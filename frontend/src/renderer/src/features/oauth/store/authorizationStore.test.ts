import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/authorization', () => ({
  describeAuthorization: vi.fn(),
  decideAuthorization: vi.fn()
}))
vi.mock('../lib/returnToProgram', () => ({ returnToProgram: vi.fn() }))

import { ApiError } from '../../../shared/api/client'
import { decideAuthorization, describeAuthorization, type Proposal } from '../api/authorization'
import type { AuthorizeRequest } from '../lib/authorizeRequest'
import { returnToProgram } from '../lib/returnToProgram'
import { useAuthorizationStore } from './authorizationStore'

const REQUEST = { client_id: 'abc' } as AuthorizeRequest
const PROPOSAL: Proposal = {
  client: { name: 'Claude', host: 'claude.ai' },
  redirect: { host: 'claude.ai', kind: 'web' },
  scopes: [
    { id: 'perfil.ler', summary: 'Ver o seu perfil' },
    { id: 'mensagens.ler', summary: 'Ler e buscar as mensagens que você vê' }
  ]
}

const st = (): ReturnType<typeof useAuthorizationStore.getState> => useAuthorizationStore.getState()

beforeEach(() => {
  vi.mocked(describeAuthorization).mockReset().mockResolvedValue(PROPOSAL)
  vi.mocked(decideAuthorization)
    .mockReset()
    .mockResolvedValue({ redirect_to: 'https://claude.ai/cb?code=x' })
  vi.mocked(returnToProgram).mockReset().mockResolvedValue(true)
})

describe('carregar o pedido', () => {
  it('mostra o pedido com todas as permissões marcadas', async () => {
    const loading = st().load(REQUEST)
    expect(st().view).toEqual({ kind: 'loading' })
    await loading
    expect(st().view).toEqual({ kind: 'ready', proposal: PROPOSAL })
    expect(st().granted).toEqual(['perfil.ler', 'mensagens.ler'])
  })

  it('recusado pelo servidor: a frase dele e a volta, sem redirecionar sozinho', async () => {
    vi.mocked(describeAuthorization).mockRejectedValue(
      new ApiError(400, 'O programa pediu permissões que não existem.', 'invalid_scope', {
        redirect_to: 'https://claude.ai/cb?error=invalid_scope'
      })
    )
    await st().load(REQUEST)
    expect(st().view).toEqual({
      kind: 'error',
      message: 'O programa pediu permissões que não existem.',
      returnUrl: 'https://claude.ai/cb?error=invalid_scope',
      retry: false
    })
    expect(returnToProgram).not.toHaveBeenCalled()
  })

  it('sem volta, ou com volta perigosa: nenhum botão de voltar', async () => {
    for (const redirect_to of ['', 'javascript:alert(1)']) {
      vi.mocked(describeAuthorization).mockRejectedValue(
        new ApiError(400, 'Não reconhecemos este programa.', 'invalid_client', { redirect_to })
      )
      await st().load(REQUEST)
      expect(st().view).toMatchObject({ kind: 'error', returnUrl: null, retry: false })
    }
  })

  it('programa fora do ar, limite ou sem rede: dá para tentar de novo', async () => {
    for (const err of [
      new ApiError(400, 'Tente em um minuto.', 'client_unavailable', { redirect_to: '' }),
      new ApiError(429, 'muitos pedidos, espere um pouco'),
      new TypeError('Failed to fetch')
    ]) {
      vi.mocked(describeAuthorization).mockRejectedValue(err)
      await st().load(REQUEST)
      expect(st().view).toMatchObject({ kind: 'error', returnUrl: null, retry: true })
    }
  })

  it('resposta de um pedido antigo não passa por cima do novo', async () => {
    let answer: (p: Proposal) => void = () => {}
    vi.mocked(describeAuthorization).mockReturnValueOnce(new Promise((r) => (answer = r)))
    const old = st().load(REQUEST)
    await st().load({ ...REQUEST, client_id: 'def' })
    answer({ ...PROPOSAL, client: { name: 'Outro', host: '' } })
    await old
    expect(st().view).toEqual({ kind: 'ready', proposal: PROPOSAL })
  })
})

describe('decidir', () => {
  beforeEach(() => st().load(REQUEST))

  it('autoriza só o que ficou marcado e volta para o programa', async () => {
    st().toggle('perfil.ler')
    expect(st().granted).toEqual(['mensagens.ler'])
    await st().decide(true)
    expect(decideAuthorization).toHaveBeenCalledWith(REQUEST, true, ['mensagens.ler'])
    expect(returnToProgram).toHaveBeenCalledWith('https://claude.ai/cb?code=x')
    expect(st().view).toEqual({ kind: 'done', approved: true, returned: true })
  })

  it('marcar de novo volta a permissão', () => {
    st().toggle('perfil.ler')
    st().toggle('perfil.ler')
    expect([...st().granted].sort()).toEqual(['mensagens.ler', 'perfil.ler'])
  })

  it('sem nenhuma permissão não autoriza, mas dá para recusar', async () => {
    st().toggle('perfil.ler')
    st().toggle('mensagens.ler')
    await st().decide(true)
    expect(decideAuthorization).not.toHaveBeenCalled()
    await st().decide(false)
    expect(decideAuthorization).toHaveBeenCalledWith(REQUEST, false, [])
    expect(st().view).toEqual({ kind: 'done', approved: false, returned: true })
  })

  it('clique duplo manda uma vez só', async () => {
    const first = st().decide(true)
    expect(st().sending).toBe('approve')
    await Promise.all([first, st().decide(true), st().decide(false)])
    expect(decideAuthorization).toHaveBeenCalledOnce()
    expect(st().sending).toBeNull()
  })

  it('sem rede: fica na tela, com o aviso e o que estava marcado', async () => {
    vi.mocked(decideAuthorization).mockRejectedValue(new TypeError('Failed to fetch'))
    st().toggle('perfil.ler')
    await st().decide(true)
    expect(st().view.kind).toBe('ready')
    expect(st().granted).toEqual(['mensagens.ler'])
    expect(st().notice).toBe(
      'Não deu para falar com a Salinha. Confira a internet e tente de novo.'
    )
  })

  it('o pedido deixou de valer: vira erro', async () => {
    vi.mocked(decideAuthorization).mockRejectedValue(
      new ApiError(400, 'Não reconhecemos este programa.', 'invalid_client', { redirect_to: '' })
    )
    await st().decide(true)
    expect(st().view).toMatchObject({ kind: 'error', message: 'Não reconhecemos este programa.' })
  })

  it('não abriu o programa: a tela sabe', async () => {
    vi.mocked(returnToProgram).mockResolvedValue(false)
    await st().decide(true)
    expect(st().view).toEqual({ kind: 'done', approved: true, returned: false })
  })
})

import { describe, expect, it, vi } from 'vitest'
import { fetchProof, type ProofDeps } from './conduta'

const png = new Blob(['x'], { type: 'image/png' })

function deps(responses: Response[], refreshed = true): ProofDeps & { calls: [string, RequestInit][] } {
  const calls: [string, RequestInit][] = []
  let token = 'velho'
  return {
    calls,
    baseUrl: 'https://salinha/api',
    token: () => token,
    refresh: vi.fn(async () => {
      token = 'novo'
      return refreshed
    }),
    fetch: async (url, init) => {
      calls.push([url, init])
      return responses.shift() as Response
    }
  }
}

describe('fetchProof', () => {
  it('baixa a imagem com o token, pela rota do servidor', async () => {
    const d = deps([new Response(png, { status: 200 })])
    const blob = await fetchProof('s1', 'p1', d)
    expect(blob.size).toBe(1)
    expect(d.calls[0][0]).toBe('https://salinha/api/servers/s1/conduta/provas/p1')
    expect(d.calls[0][1].headers).toEqual({ Authorization: 'Bearer velho' })
  })
  it('token vencido: renova e tenta de novo uma vez', async () => {
    const d = deps([new Response(null, { status: 401 }), new Response(png, { status: 200 })])
    await fetchProof('s1', 'p1', d)
    expect(d.calls).toHaveLength(2)
    expect(d.calls[1][1].headers).toEqual({ Authorization: 'Bearer novo' })
  })
  it('sem permissão vira erro', async () => {
    await expect(fetchProof('s1', 'p1', deps([new Response(null, { status: 404 })]))).rejects.toMatchObject({
      status: 404
    })
  })
  it('renovação recusada não tenta de novo', async () => {
    const d = deps([new Response(null, { status: 401 })], false)
    await expect(fetchProof('s1', 'p1', d)).rejects.toMatchObject({ status: 401 })
    expect(d.calls).toHaveLength(1)
  })
})

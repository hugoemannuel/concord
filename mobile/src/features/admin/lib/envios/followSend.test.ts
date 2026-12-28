import { ApiError } from '../../../../shared/api/client'
import type { ComunicadoEnvio, ComunicadoProgress, ComunicadosOverview } from '../../api/envios/comunicados'
import { followSend, lostAnswer, MAX_MISSES } from './followSend'

const envio = (over: Partial<ComunicadoEnvio> = {}): ComunicadoEnvio => ({ id: 'novo', text: 'Oi', sent: 3, failed: ['x'], finished_at: '2026-12-14T12:00:00Z', ...over }) as ComunicadoEnvio
const sending = { id: 'novo', test: false } as ComunicadoProgress
const page = (over: Partial<ComunicadosOverview>): ComunicadosOverview => ({ accounts: 4, sending: null, history: [], ...over })
const wait = jest.fn(async () => {})
const reads = (...pages: (ComunicadosOverview | Error)[]) =>
  jest.fn(async () => {
    const next = pages.length > 1 ? pages.shift() : pages[0]
    if (next instanceof Error) throw next
    return next as ComunicadosOverview
  })

describe('followSend', () => {
  it('espera o servidor terminar e devolve o resultado do histórico', async () => {
    const load = reads(page({ sending, history: [envio({ finished_at: null })] }), new Error('rede'), page({ history: [envio()] }))
    expect(await followSend(' Oi ', new Set(), { load, wait })).toEqual({ kind: 'result', result: { sent: 3, failed: ['x'] } })
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('o mesmo texto de um envio antigo não conta como este', async () => {
    const load = reads(page({ history: [envio({ id: 'antigo' })] }))
    expect(await followSend('Oi', new Set(['antigo']), { load, wait })).toEqual({ kind: 'none' })
  })

  it('servidor parou no meio, ou a rede não volta: não dá para saber', async () => {
    expect(await followSend('Oi', new Set(), { load: reads(page({ history: [envio({ finished_at: null })] })), wait })).toEqual({ kind: 'unknown' })
    const offline = reads(new Error('rede'))
    expect(await followSend('Oi', new Set(), { load: offline, wait })).toEqual({ kind: 'unknown' })
    expect(offline).toHaveBeenCalledTimes(MAX_MISSES)
  })
})

it('lostAnswer: tempo esgotado e rede caída; recusa do servidor não', () => {
  expect(lostAnswer(new ApiError(0, 'Request timed out'))).toBe(true)
  expect(lostAnswer(new TypeError('Network request failed'))).toBe(true)
  expect(lostAnswer(new ApiError(409, 'x', 'busy'))).toBe(false)
})

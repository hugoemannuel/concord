import { fetchCredits, fetchUnseenGifts, type CreditsView } from '../api/creditos'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { resetCreditos, startCreditos } from './creditosLive'
import { useCreditosStore } from './creditosStore'

jest.mock('../api/creditos', () => ({ ...jest.requireActual('../api/creditos'), fetchCredits: jest.fn(), fetchEntries: jest.fn(), fetchUnseenGifts: jest.fn() }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn() }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn() }))

const view = { balance_cents: 500, entries: [], pending: [] } as unknown as CreditsView
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  resetCreditos()
  jest.mocked(fetchCredits).mockReset().mockResolvedValue(view)
  jest.mocked(fetchUnseenGifts).mockReset().mockResolvedValue([])
})

it('carrega ao abrir e de novo quando a conexão volta; desligar solta tudo; sair da conta limpa', async () => {
  const off = [jest.fn(), jest.fn()]
  jest.mocked(onWsEvent).mockReturnValue(off[0])
  jest.mocked(onRealtimeReconnect).mockReturnValue(off[1])
  const stop = startCreditos()
  await flush()
  expect(useCreditosStore.getState().view).toEqual(view)

  jest.mocked(onRealtimeReconnect).mock.calls[0][0]()
  expect(fetchCredits).toHaveBeenCalledTimes(2)
  expect(fetchUnseenGifts).toHaveBeenCalledTimes(2)

  stop()
  expect(off[0]).toHaveBeenCalled()
  expect(off[1]).toHaveBeenCalled()
  resetCreditos()
  expect(useCreditosStore.getState().view).toBeNull()
})

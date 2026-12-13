import { act, renderHook } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { getPurgeProgress, startPurge } from '../api/messagePurge'
import { usePurgeSession } from './usePurgeSession'

jest.mock('../api/messagePurge', () => ({ getPurgeProgress: jest.fn(), startPurge: jest.fn() }))

const progress = getPurgeProgress as jest.Mock
const start = startPurge as jest.Mock

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
})
afterEach(() => jest.useRealTimers())

describe('usePurgeSession', () => {
  it('termina uma vez só, mesmo com respostas lentas acumuladas', async () => {
    progress.mockResolvedValueOnce({ remaining: 5, total: 5 })
    const pending: ((v: unknown) => void)[] = []
    progress.mockImplementation(() => new Promise((resolve) => pending.push(resolve)))
    const onDone = jest.fn()
    await renderHook(() => usePurgeSession(onDone))
    await act(async () => {
      jest.advanceTimersByTime(3000)
      jest.advanceTimersByTime(3000)
    })
    await act(async () => {
      pending.forEach((resolve) => resolve({ remaining: 0 }))
    })
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(onDone).toHaveBeenCalledWith(5)
  })

  it('falha de rede no acompanhamento não derruba nada', async () => {
    progress.mockResolvedValueOnce({ remaining: 5, total: 5 }).mockRejectedValue(new Error('rede'))
    const onDone = jest.fn()
    const { result } = await renderHook(() => usePurgeSession(onDone))
    await act(async () => {
      jest.advanceTimersByTime(3000)
    })
    expect(result.current.view).toBe('progress')
    expect(onDone).not.toHaveBeenCalled()
  })

  it('limpeza já rodando em outro aparelho: lê o progresso na hora', async () => {
    progress.mockResolvedValueOnce({ remaining: 0 }).mockResolvedValueOnce({ remaining: 40, total: 90 })
    start.mockRejectedValue(new ApiError(409, 'x', 'purge_running'))
    const { result } = await renderHook(() => usePurgeSession(jest.fn()))
    await act(async () => {
      await result.current.start({ where: 'all', since: 'all' }, 'x')
    })
    expect(result.current.view).toBe('progress')
    expect(result.current.progress).toEqual({ remaining: 40, total: 90 })
  })
})

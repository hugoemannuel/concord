import { act, renderHook } from '@testing-library/react-native'
import { realtime } from '../../../shared/api/realtime'
import { useTypingSender } from './useTypingSender'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() } }))

beforeEach(() => jest.clearAllMocks())

describe('useTypingSender', () => {
  it('avisa na primeira tecla, segura os próximos 3 s e manda stop ao enviar', async () => {
    const { result } = await renderHook(() => useTypingSender('channel:c1'))
    await act(async () => result.current.onDraftChange('o'))
    await act(async () => result.current.onDraftChange('oi'))
    expect(realtime.sendEvent).toHaveBeenCalledTimes(1)
    expect(realtime.sendEvent).toHaveBeenCalledWith('typing', { room: 'channel:c1' })
    await act(async () => result.current.onSent())
    expect(realtime.sendEvent).toHaveBeenLastCalledWith('typing:stop', { room: 'channel:c1' })
  })

  it('apagar o campo ou sair da sala manda stop', async () => {
    const { result, unmount } = await renderHook(() => useTypingSender('conversation:d1'))
    await act(async () => result.current.onDraftChange('a'))
    await act(async () => result.current.onDraftChange(''))
    expect(realtime.sendEvent).toHaveBeenLastCalledWith('typing:stop', { room: 'conversation:d1' })
    await act(async () => result.current.onDraftChange('b'))
    await act(async () => unmount())
    expect(realtime.sendEvent).toHaveBeenLastCalledWith('typing:stop', { room: 'conversation:d1' })
  })

  it('sem sala (post que ainda não existe) não avisa ninguém', async () => {
    jest.mocked(realtime.sendEvent).mockClear()
    const { result } = await renderHook(() => useTypingSender(null))
    await act(async () => result.current.onDraftChange('a'))
    expect(realtime.sendEvent).not.toHaveBeenCalled()
  })
})

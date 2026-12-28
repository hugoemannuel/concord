import { act, renderHook } from '@testing-library/react-native'
import * as SecureStore from 'expo-secure-store'
import { createServerPref } from './serverPref'

jest.mock('expo-secure-store')

const isOn = (v: unknown): v is boolean => typeof v === 'boolean'
beforeEach(() => jest.clearAllMocks())

describe('createServerPref', () => {
  it('lê do aparelho uma vez só; guardado estragado vale o padrão', () => {
    jest.mocked(SecureStore.getItem).mockReturnValueOnce('true').mockReturnValueOnce('{quebrado')
    const pref = createServerPref('ocultar', false, isOn)
    expect([pref.get('u', 's1'), pref.get('u', 's1'), pref.get('u', 's2')]).toEqual([true, true, false])
    expect(SecureStore.getItem).toHaveBeenCalledTimes(2)
    expect(SecureStore.getItem).toHaveBeenCalledWith('ocultar.u.s1')
  })

  it('mudar redesenha quem usa e guarda, só daquela pessoa naquele servidor', async () => {
    const pref = createServerPref('ocultar', false, isOn)
    const { result } = await renderHook(() => [pref.useValue('u', 's1'), pref.useValue('u', 's2'), pref.useValue(undefined, 's1')])
    expect(result.current).toEqual([false, false, false])
    await act(async () => pref.set('u', 's1', true))
    expect(result.current).toEqual([true, false, false])
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('ocultar.u.s1', 'true')
  })
})

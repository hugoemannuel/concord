import { startActivityAsync } from 'expo-intent-launcher'
import { Linking } from 'react-native'
import { openPhoneAccess, phoneActivityPort } from './phoneActivityNative'

let mockModule: Record<string, jest.Mock> | null = null
jest.mock('expo', () => ({ requireOptionalNativeModule: () => mockModule }))
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { android: { package: 'com.salinha.app' } } } }))

const start = jest.mocked(startActivityAsync)
beforeEach(() => {
  start.mockReset().mockResolvedValue({ resultCode: 0 })
  jest.spyOn(Linking, 'openSettings').mockResolvedValue()
})

describe('porta do Android', () => {
  it('APK sem o módulo: null', () => {
    mockModule = null
    expect(phoneActivityPort()).toBeNull()
  })
})

describe('telas do Android', () => {
  it('abre a da Salinha', async () => {
    await openPhoneAccess()
    expect(start.mock.calls).toEqual([['android.settings.USAGE_ACCESS_SETTINGS', { data: 'package:com.salinha.app' }]])
  })

  it('sem ela, a lista; sem a lista, os ajustes do app', async () => {
    start.mockRejectedValueOnce(new Error('sem tela'))
    await openPhoneAccess()
    expect(start).toHaveBeenLastCalledWith('android.settings.USAGE_ACCESS_SETTINGS', undefined)
    expect(Linking.openSettings).not.toHaveBeenCalled()
    start.mockRejectedValue(new Error('sem tela'))
    await openPhoneAccess()
    expect(Linking.openSettings).toHaveBeenCalledTimes(1)
  })
})

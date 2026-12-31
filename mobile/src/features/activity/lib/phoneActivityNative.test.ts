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

  it('parar de ouvir a música solta o ouvinte e o player', () => {
    const remove = jest.fn()
    mockModule = { addListener: jest.fn(() => ({ remove })), watchMusic: jest.fn(), stopMusic: jest.fn() }
    const onChange = jest.fn()
    const off = phoneActivityPort()!.watchMusic(['com.spotify.music'], onChange)
    expect(mockModule.addListener).toHaveBeenCalledWith('onMusicChange', onChange)
    expect(mockModule.watchMusic).toHaveBeenCalledWith(['com.spotify.music'])
    off()
    expect(remove).toHaveBeenCalled()
    expect(mockModule.stopMusic).toHaveBeenCalled()
  })
})

describe('telas do Android', () => {
  it('abre a da Salinha', async () => {
    await openPhoneAccess('games')
    expect(start.mock.calls).toEqual([['android.settings.USAGE_ACCESS_SETTINGS', { data: 'package:com.salinha.app' }]])
    start.mockClear()
    await openPhoneAccess('music')
    expect(start.mock.calls).toEqual([
      ['android.settings.NOTIFICATION_LISTENER_DETAIL_SETTINGS', { extra: { 'android.provider.extra.NOTIFICATION_LISTENER_COMPONENT_NAME': 'com.salinha.app/com.salinha.phoneactivity.MediaAccessService' } }]
    ])
  })

  it('sem ela, a lista; sem a lista, os ajustes do app', async () => {
    start.mockRejectedValueOnce(new Error('sem tela'))
    await openPhoneAccess('music')
    expect(start).toHaveBeenLastCalledWith('android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS', undefined)
    expect(Linking.openSettings).not.toHaveBeenCalled()
    start.mockRejectedValue(new Error('sem tela'))
    await openPhoneAccess('games')
    expect(Linking.openSettings).toHaveBeenCalledTimes(1)
  })
})

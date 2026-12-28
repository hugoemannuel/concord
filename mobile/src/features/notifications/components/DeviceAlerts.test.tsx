import { fireEvent, render, screen } from '@testing-library/react-native'
import { startActivityAsync } from 'expo-intent-launcher'
import * as Notifications from 'expo-notifications'
import { useNotificationPrefsStore } from '../store/notificationPrefsStore'
import { DeviceAlerts } from './DeviceAlerts'

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { android: { package: 'com.exemplo' } } } }))

const permission = (granted: boolean) => jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted } as never)

describe('DeviceAlerts', () => {
  it('desliga os avisos deste aparelho', async () => {
    permission(true)
    await render(<DeviceAlerts />)
    await fireEvent(screen.getByLabelText('Receber avisos neste aparelho'), 'valueChange', false)
    expect(useNotificationPrefsStore.getState().enabled).toBe(false)
    useNotificationPrefsStore.setState({ enabled: true })
  })

  it('o Android está bloqueando: diz isso e leva aos ajustes da Salinha', async () => {
    permission(false)
    await render(<DeviceAlerts />)
    expect(await screen.findByText('O Android está bloqueando os avisos da Salinha. Libere nos ajustes.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir ajustes do Android' }))
    expect(startActivityAsync).toHaveBeenCalledWith('android.settings.APP_NOTIFICATION_SETTINGS', { extra: { 'android.provider.extra.APP_PACKAGE': 'com.exemplo' } })
  })
})

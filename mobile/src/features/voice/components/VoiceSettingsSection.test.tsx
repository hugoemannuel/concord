import { fireEvent, render, screen } from '@testing-library/react-native'
import * as SecureStore from 'expo-secure-store'
import { useVoiceProcessingStore } from '../store/voiceProcessingStore'
import { VoiceSettingsSection } from './VoiceSettingsSection'

jest.mock('expo-secure-store')

describe('VoiceSettingsSection', () => {
  beforeEach(() => {
    useVoiceProcessingStore.setState(useVoiceProcessingStore.getInitialState(), true)
    jest.mocked(SecureStore).setItemAsync.mockResolvedValue()
  })

  it('as três chaves do microfone, ligadas, com o que cada uma faz', async () => {
    await render(<VoiceSettingsSection />)
    for (const name of ['Supressão de ruído', 'Cancelamento de eco', 'Ganho automático']) {
      expect(screen.getByRole('switch', { name })).toHaveProp('value', true)
    }
    expect(screen.getByText('Corta barulho de fundo, como ventilador, teclado e rua.')).toBeOnTheScreen()
    expect(screen.getByText('Evita que os outros ouçam o eco da própria voz quando você usa o alto-falante.')).toBeOnTheScreen()
    expect(screen.getByText('Ajusta sozinho o volume do seu microfone.')).toBeOnTheScreen()
  })

  it('desligar a supressão de ruído muda só ela', async () => {
    await render(<VoiceSettingsSection />)
    await fireEvent(screen.getByRole('switch', { name: 'Supressão de ruído' }), 'valueChange', false)
    expect(useVoiceProcessingStore.getState()).toMatchObject({ noiseSuppression: false, echoCancellation: true, autoGainControl: true })
    expect(screen.getByRole('switch', { name: 'Supressão de ruído' })).toHaveProp('value', false)
  })
})

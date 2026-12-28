import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { requestRecordingPermissionsAsync } from 'expo-audio'
import { useToastStore } from '../../../shared/store/toastStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useCameraStore } from '../../call/store/cameraStore'
import { clipPlayer } from '../../soundboard/lib/soundboardPlayer'
import { usePushToTalkStore } from '../store/pushToTalkStore'
import { MicTest } from './MicTest'
import { VideoSettings } from './VideoSettings'
import { VoiceInputMode } from './VoiceInputMode'

jest.mock('expo-secure-store')
const mockRecorder = { uri: 'file:///teste.m4a', prepareToRecordAsync: jest.fn().mockResolvedValue(undefined), record: jest.fn(), stop: jest.fn().mockResolvedValue(undefined) }
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(),
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
  useAudioRecorder: () => mockRecorder,
  useAudioRecorderState: () => ({ metering: -30 })
}))
jest.mock('../../soundboard/lib/soundboardPlayer', () => ({ clipPlayer: { play: jest.fn(), stopAll: jest.fn() } }))
jest.mock('../../call/components/VideoPreview', () => {
  const { Text } = jest.requireActual('react-native')
  return { VideoPreview: () => <Text>minha câmera</Text> }
})

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const level = () => screen.getByLabelText('Nível do microfone').props.accessibilityValue.now

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(requestRecordingPermissionsAsync).mockResolvedValue({ granted: true } as never)
  useCallSessionStore.getState().reset()
  useCameraStore.getState().reset()
})

describe('MicTest', () => {
  it('grava mostrando o nível, toca de volta e termina', async () => {
    await render(<MicTest />)
    expect(level()).toBe(0)
    await press('Testar')
    expect(level()).toBe(50)
    await press('Parar')
    expect(clipPlayer.play).toHaveBeenCalledWith('file:///teste.m4a', 1, expect.any(Function), expect.any(Number))
    expect(screen.getByText('Tocando a sua voz…')).toBeOnTheScreen()
    await act(async () => jest.mocked(clipPlayer.play).mock.calls[0]![2]!())
    expect(screen.getByRole('button', { name: 'Testar' })).toBeOnTheScreen()
  })

  it('sem permissão, avisa e não grava', async () => {
    jest.mocked(requestRecordingPermissionsAsync).mockResolvedValue({ granted: false } as never)
    await render(<MicTest />)
    await press('Testar')
    expect(mockRecorder.record).not.toHaveBeenCalled()
    expect(useToastStore.getState().current?.text).toBe('Não foi possível abrir o microfone.')
  })

  it('sair da tela gravando fecha o microfone', async () => {
    const view = await render(<MicTest />)
    await press('Testar')
    await view.unmount()
    expect(mockRecorder.stop).toHaveBeenCalled()
    expect(clipPlayer.play).not.toHaveBeenCalled()
  })

  it('na chamada não dá para testar, e diz por quê', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'ch1', name: 'Geral' })
    await render(<MicTest />)
    expect(screen.getByRole('button', { name: 'Testar' })).toBeDisabled()
    expect(screen.getByText('Saia da chamada para testar o microfone.')).toBeOnTheScreen()
  })
})

it('modo de entrada: apertar para falar mostra o atraso ao soltar', async () => {
  usePushToTalkStore.setState({ mode: 'voice', releaseMs: 200 })
  await render(<VoiceInputMode />)
  expect(screen.queryByText('Atraso ao soltar')).toBeNull()
  await fireEvent.press(screen.getByRole('radio', { name: 'Apertar para falar' }))
  await fireEvent.press(screen.getByRole('radio', { name: '500 ms' }))
  expect(usePushToTalkStore.getState()).toMatchObject({ mode: 'push', releaseMs: 500 })
})

it('testar vídeo abre e fecha a prévia; com a câmera na chamada, não', async () => {
  await render(<VideoSettings />)
  await press('Testar vídeo')
  expect(screen.getByText('minha câmera')).toBeOnTheScreen()
  await press('Parar teste')
  expect(screen.queryByText('minha câmera')).toBeNull()
  await act(async () => useCameraStore.getState().setOn(true))
  expect(screen.getByRole('button', { name: 'Testar vídeo' })).toBeDisabled()
})

import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as DocumentPicker from 'expo-document-picker'
import { playSound } from '../../call/lib/sounds/soundPlayer'
import { useAppSoundsStore } from '../store/appSoundsStore'
import { AppSoundsSettings } from './AppSoundsSettings'
import { EventSoundRow } from './EventSoundRow'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
jest.mock('../../call/lib/sounds/soundPlayer', () => ({ playSound: jest.fn() }))
jest.mock('../api/appSounds', () => ({ getAppSounds: jest.fn(), saveAppSounds: jest.fn(() => Promise.resolve({})), uploadAppSound: jest.fn(), deleteAppSound: jest.fn() }))

const actions = { upload: jest.fn(() => Promise.resolve()), removeCustom: jest.fn(() => Promise.resolve()) }
const store = () => useAppSoundsStore.getState()

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  store().reset()
  useAppSoundsStore.setState(actions)
})
afterEach(() => jest.useRealTimers())

describe('AppSoundsSettings', () => {
  it('troca o pacote e toca a amostra', async () => {
    await render(<AppSoundsSettings />)
    await fireEvent.press(screen.getByRole('button', { name: /^Pacote de sons/ }))
    await fireEvent.press(screen.getByLabelText('Cristal'))
    expect(store().settings.pack).toBe('cristal')
    await fireEvent.press(screen.getByRole('button', { name: 'Ouvir' }))
    expect(playSound).toHaveBeenCalled()
  })

  it('a falha ao salvar aparece uma vez, no geral', async () => {
    useAppSoundsStore.setState({ error: { event: null, message: 'Não deu' } })
    await render(<AppSoundsSettings />)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })
})

describe('EventSoundRow', () => {
  it('envia o áudio escolhido; desistir não envia nada', async () => {
    const pick = jest.mocked(DocumentPicker.getDocumentAsync)
    pick.mockResolvedValueOnce({ canceled: true, assets: null } as never)
    await render(<EventSoundRow event="mute" label="Silenciar" />)
    await act(async () => void fireEvent.press(screen.getByLabelText('Enviar áudio: Silenciar')))
    expect(actions.upload).not.toHaveBeenCalled()
    pick.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file://a.mp3', name: 'a.mp3', mimeType: 'audio/mpeg', size: 10 }] } as never)
    await act(async () => void fireEvent.press(screen.getByLabelText('Enviar áudio: Silenciar')))
    expect(actions.upload).toHaveBeenCalledWith('mute', { uri: 'file://a.mp3', name: 'a.mp3', mimeType: 'audio/mpeg', size: 10 })
  })

  it('áudio próprio pode ser ouvido e removido; ocupado, só ouvir', async () => {
    useAppSoundsStore.setState({ custom: { mute: '/x' }, error: { event: 'mute', message: 'Muito grande' } })
    await render(<EventSoundRow event="mute" label="Silenciar" />)
    expect(screen.getByText('Muito grande')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Ouvir: Silenciar'))
    expect(playSound).toHaveBeenCalledWith('mute')
    await fireEvent.press(screen.getByLabelText('Remover áudio: Silenciar'))
    expect(actions.removeCustom).toHaveBeenCalledWith('mute')
    await act(async () => useAppSoundsStore.setState({ busy: { event: 'mute', kind: 'upload' } }))
    expect(screen.queryByLabelText('Remover áudio: Silenciar')).toBeNull()
    expect(screen.getByText('Salvando…')).toBeOnTheScreen()
  })
})

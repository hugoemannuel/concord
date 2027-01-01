import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState } from 'react-native'
import { openPhoneAccess } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'
import { PhoneActivitySettings } from './PhoneActivitySettings'

let mockAllowed: boolean | null = null
jest.mock('../lib/phoneActivityNative', () => ({ phoneActivityPort: () => (mockAllowed === null ? null : { allowed: () => mockAllowed }), openPhoneAccess: jest.fn(() => Promise.resolve()) }))
jest.mock('../../../shared/lib/savedJson', () => ({ readSavedJson: () => null, writeSavedJson: jest.fn() }))

const GAMES = 'Mostrar o jogo que estou jogando'
const prefs = () => usePhoneActivityPrefsStore.getState().prefs

beforeEach(() => {
  mockAllowed = false
  usePhoneActivityPrefsStore.setState(usePhoneActivityPrefsStore.getInitialState(), true)
  usePhoneActivityPrefsStore.getState().use('u1')
})

describe('Configurações → Atividade → Neste celular', () => {
  it('começa ligado, dizendo que falta liberar no Android, e só oferece o jogo', async () => {
    await render(<PhoneActivitySettings />)
    expect(screen.getByRole('switch', { name: GAMES })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Mostrar na hora o que for novo' })).toBeChecked()
    expect(screen.getByText(/Falta liberar/)).toBeOnTheScreen()
    expect(screen.queryByText(/música e o artista|notificações/)).toBeNull()
  })

  it('desligar tira o aviso e as opções', async () => {
    await render(<PhoneActivitySettings />)
    await fireEvent(screen.getByRole('switch', { name: GAMES }), 'valueChange', false)
    expect(prefs().games).toBe(false)
    expect(screen.queryByText(/Falta liberar/)).toBeNull()
    expect(screen.queryByText('Como aparece')).toBeNull()
  })

  it('o atalho abre a tela do Android; liberado lá, o aviso some', async () => {
    const onState = jest.spyOn(AppState, 'addEventListener')
    await render(<PhoneActivitySettings />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir “Acesso ao uso”' }))
    expect(openPhoneAccess).toHaveBeenCalled()
    mockAllowed = true
    await act(async () => onState.mock.calls.forEach(([, listener]) => listener('active')))
    expect(screen.queryByText(/Falta liberar/)).toBeNull()
  })

  it('esconde um jogo da lista', async () => {
    usePhoneActivityPrefsStore.getState().noteItem('Free Fire')
    await render(<PhoneActivitySettings />)
    await fireEvent(screen.getByRole('switch', { name: 'Free Fire' }), 'valueChange', false)
    expect(prefs().items).toMatchObject([{ name: 'Free Fire', on: false }])
  })

  it('APK sem o módulo: não oferece', async () => {
    mockAllowed = null
    await render(<PhoneActivitySettings />)
    expect(screen.queryByText('Neste celular')).toBeNull()
  })
})

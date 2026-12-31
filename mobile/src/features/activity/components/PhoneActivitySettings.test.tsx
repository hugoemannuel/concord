import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { PhoneAccess } from '../lib/phoneActivity'
import { openPhoneAccess } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'
import { PhoneActivitySettings } from './PhoneActivitySettings'

let mockAccess: PhoneAccess | null = null
jest.mock('../lib/phoneActivityNative', () => ({ phoneActivityPort: () => mockAccess && { access: () => mockAccess }, openPhoneAccess: jest.fn(() => Promise.resolve()) }))
jest.mock('../../../shared/lib/savedJson', () => ({ readSavedJson: () => null, writeSavedJson: jest.fn() }))

const GAMES = 'Mostrar o jogo que estou jogando'
const prefs = () => usePhoneActivityPrefsStore.getState().prefs

beforeEach(() => {
  mockAccess = { games: false, music: false }
  usePhoneActivityPrefsStore.setState(usePhoneActivityPrefsStore.getInitialState(), true)
  usePhoneActivityPrefsStore.getState().use('u1')
})

describe('Configurações → Atividade → Neste celular', () => {
  it('começa ligado, dizendo que falta liberar os dois no Android', async () => {
    await render(<PhoneActivitySettings />)
    expect(screen.getByRole('switch', { name: GAMES })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Mostrar a música que estou ouvindo' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Mostrar na hora o que for novo' })).toBeChecked()
    expect(screen.getAllByText(/Falta liberar/)).toHaveLength(2)
  })

  it('desligar os dois tira os avisos e as opções', async () => {
    await render(<PhoneActivitySettings />)
    await fireEvent(screen.getByRole('switch', { name: GAMES }), 'valueChange', false)
    await fireEvent(screen.getByRole('switch', { name: 'Mostrar a música que estou ouvindo' }), 'valueChange', false)
    expect(prefs()).toMatchObject({ games: false, music: false })
    expect(screen.queryByText(/Falta liberar/)).toBeNull()
    expect(screen.queryByText('Como aparece')).toBeNull()
  })

  it('o atalho abre a tela do Android; liberado lá, o aviso some', async () => {
    usePhoneActivityPrefsStore.getState().set({ music: false })
    const onState = jest.spyOn(AppState, 'addEventListener')
    await render(<PhoneActivitySettings />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir “Acesso ao uso”' }))
    expect(openPhoneAccess).toHaveBeenCalledWith('games')
    mockAccess = { games: true, music: false }
    await act(async () => onState.mock.calls.forEach(([, listener]) => listener('active')))
    expect(screen.queryByText(/Falta liberar/)).toBeNull()
  })

  it('esconde um item da lista', async () => {
    usePhoneActivityPrefsStore.getState().noteItem('jogo', 'Free Fire')
    await render(<PhoneActivitySettings />)
    await fireEvent(screen.getByRole('switch', { name: 'Free Fire' }), 'valueChange', false)
    expect(prefs().items).toMatchObject([{ name: 'Free Fire', on: false }])
  })

  it('APK sem o módulo: não oferece', async () => {
    mockAccess = null
    await render(<PhoneActivitySettings />)
    expect(screen.queryByText('Neste celular')).toBeNull()
  })
})

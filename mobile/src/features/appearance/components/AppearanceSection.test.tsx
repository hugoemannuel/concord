import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { getAppThemes, saveAppThemes } from '../api/appThemes'
import { applyTheme } from '../lib/applyTheme'
import { useCustomThemesStore } from '../store/customThemesStore'
import { AppearanceSection } from './AppearanceSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/appThemes', () => ({ getAppThemes: jest.fn(), saveAppThemes: jest.fn() }))
jest.mock('../lib/applyTheme', () => ({ applyTheme: jest.fn(() => Promise.resolve()), currentPreference: () => 'escuro' }))

beforeEach(() => {
  jest.clearAllMocks()
  useCustomThemesStore.getState().reset()
  useCallSessionStore.getState().reset()
  jest.mocked(getAppThemes).mockResolvedValue({ themes: [] })
  jest.mocked(saveAppThemes).mockImplementation((themes) => Promise.resolve({ themes }))
})

describe('AppearanceSection', () => {
  it('escolher só marca; aplicar é que troca (e reinicia)', async () => {
    await render(<AppearanceSection />)
    expect(screen.queryByRole('button', { name: 'Aplicar tema' })).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: 'Claro' }))
    expect(applyTheme).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar tema' }))
    expect(applyTheme).toHaveBeenCalledWith('claro', [])
  })

  it('em chamada não deixa trocar: reiniciar derrubaria a ligação', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active' })
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Claro' }))
    expect(screen.getByRole('button', { name: 'Aplicar tema' })).toBeDisabled()
    expect(screen.getByText(/Saia da chamada/)).toBeOnTheScreen()
  })

  it('criar tema: salva na conta e já fica escolhido', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.changeText(screen.getByLabelText('Nome do tema'), 'Noite')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tema' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Noite' })).toBeOnTheScreen())
    expect(screen.getByRole('button', { name: 'Aplicar tema' })).toBeEnabled()
  })

  it('escolher uma cor não fecha o seletor nem perde as outras escolhas', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo: #7c3aed' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo: #111827' }))
    expect(screen.getByLabelText('Fundo (código)').props.value).toBe('#111827')
  })

  it('falha ao salvar avisa e não deixa um tema fantasma na lista', async () => {
    jest.mocked(saveAppThemes).mockRejectedValue(new Error('offline'))
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tema' }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeOnTheScreen())
    expect(useCustomThemesStore.getState().themes).toEqual([])
  })
})

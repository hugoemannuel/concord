import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { getAppThemes, saveAppThemes, uploadThemeImage } from '../api/appThemes'
import { setSeasonClock } from '../../../shared/theme/natalSeason'
import { applyTheme, currentPreference, switchNatal } from '../lib/applyTheme'
import { useNatalPrefsStore } from '../../seasonal/store/natalPrefsStore'
import { useCustomThemesStore } from '../store/customThemesStore'
import { useThemeEditorStore } from '../store/themeEditorStore'
import { AppearanceSection } from './AppearanceSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../lib/themeImageFile', () => ({ ...jest.requireActual('../lib/themeImageFile'), shrinkImage: jest.fn(() => Promise.resolve({ uri: 'file:///menor.webp', name: 'menor.webp', mimeType: 'image/webp' })) }))
jest.mock('../api/appThemes', () => ({ getAppThemes: jest.fn(), saveAppThemes: jest.fn(), uploadThemeImage: jest.fn() }))
jest.mock('../lib/applyTheme', () => ({ applyTheme: jest.fn(() => Promise.resolve()), switchNatal: jest.fn(() => Promise.resolve()), currentPreference: jest.fn(() => 'escuro') }))

beforeEach(() => {
  jest.clearAllMocks()
  useCustomThemesStore.getState().reset()
  useThemeEditorStore.getState().close()
  useCallSessionStore.getState().reset()
  jest.mocked(getAppThemes).mockResolvedValue({ themes: [] })
  jest.mocked(saveAppThemes).mockImplementation((themes) => Promise.resolve({ themes }))
})

const IMAGE = '/api/app-theme-images/0f8fad5b-d9cb-469f-a165-70867728950e'
const openGroup = (title: string) => fireEvent.press(screen.getByRole('button', { name: title }))
const draft = () => useThemeEditorStore.getState().history!.present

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

  it('"Salvar e usar" salva na conta e aplica (reinicia)', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Nome e ponto de partida')
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Noite')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar e usar' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Noite' })).toBeOnTheScreen())
    const [theme] = useCustomThemesStore.getState().themes
    expect(applyTheme).toHaveBeenCalledWith(`custom-${theme.id}`, [theme])
  })

  it('escolher uma cor não fecha o seletor nem perde as outras escolhas', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Cores')
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo principal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo principal: #7c3aed' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Fundo principal: #111827' }))
    expect(screen.getByLabelText('Fundo principal (código)').props.value).toBe('#111827')
  })

  it('em chamada o editor salva sem trocar o tema', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active' })
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar tema' }))
    await waitFor(() => expect(useCustomThemesStore.getState().themes).toHaveLength(1))
    expect(applyTheme).not.toHaveBeenCalled()
  })

  it('degradê: o fundo vira duas cores, com direção; desfazer volta ao liso', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Cores')
    await fireEvent.press(within(screen.getByLabelText('Fundo principal: tipo de preenchimento')).getByRole('radio', { name: 'Degradê' }))
    expect(draft().gradients.background).toMatchObject({ type: 'linear', angle: 135 })
    await fireEvent.press(within(screen.getByLabelText('Fundo principal: direção do degradê')).getByRole('radio', { name: 'Para baixo' }))
    expect(draft().gradients.background?.angle).toBe(180)
    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }))
    expect(draft().gradients.background).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
  })

  it('brilho, vidro, efeito, fonte e cantos entram no tema', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Brilho e vidro')
    await fireEvent(screen.getByLabelText('Brilho de fundo'), 'valueChange', true)
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar vidro' }))
    await openGroup('Efeitos')
    await fireEvent.press(screen.getByRole('radio', { name: 'Neve' }))
    await openGroup('Forma e fonte')
    await fireEvent.press(screen.getByRole('radio', { name: 'Fredoka' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar cantos' }))
    expect(draft()).toMatchObject({ glow: draft().accent, glass: 5, effect: 'snow', font: 'fredoka', radius: 110 })
  })

  it('imagem de fundo: escolhe, envia e liga o véu; tirar volta ao liso', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///f.png', mimeType: 'image/png', fileSize: 10 }] } as never)
    jest.mocked(uploadThemeImage).mockResolvedValue(IMAGE)
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Imagem de fundo')
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher imagem' }))
    await waitFor(() => expect(draft().image).toBe(IMAGE))
    expect(screen.getByText('Escurecer')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar imagem' }))
    expect(draft().image).toBe('')
  })

  it('sair com mudanças pergunta antes; sem mudanças, fecha direto', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Forma e fonte')
    await fireEvent.press(screen.getByRole('radio', { name: 'Compacta' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Sair sem salvar' }))
    await waitFor(() => expect(useThemeEditorStore.getState().history).toBeNull())
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(useThemeEditorStore.getState().history).toBeNull()
  })

  it('desistir de sair volta ao editor como estava, com o grupo aberto', async () => {
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await openGroup('Forma e fonte')
    await fireEvent.press(screen.getByRole('radio', { name: 'Compacta' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Cancelar' }).at(-1)!)
    expect(screen.queryByText('Sair sem salvar?')).toBeNull()
    expect(screen.getByRole('radio', { name: 'Compacta' })).toBeSelected()
  })

  it('o Natal só aparece na temporada; em uso, mostra as opções e a volta para o tema de antes', async () => {
    await render(<AppearanceSection />)
    expect(screen.queryByRole('radio', { name: 'Natal' })).toBeNull()
    await screen.unmount()
    setSeasonClock(() => new Date(2026, 11, 20))
    jest.mocked(currentPreference).mockReturnValueOnce('natal')
    await render(<AppearanceSection />)
    setSeasonClock(null)
    expect(screen.getByRole('radio', { name: 'Natal' })).toBeChecked()
    await fireEvent(screen.getByLabelText('Neve caindo'), 'valueChange', false)
    expect(useNatalPrefsStore.getState()).toMatchObject({ snow: false, fun: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar para o meu tema' }))
    expect(switchNatal).toHaveBeenCalledWith(false)
  })

  it('falha ao salvar avisa e não deixa um tema fantasma na lista', async () => {
    jest.mocked(saveAppThemes).mockRejectedValue(new Error('offline'))
    await render(<AppearanceSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tema' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar e usar' }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeOnTheScreen())
    expect(useCustomThemesStore.getState().themes).toEqual([])
  })
})

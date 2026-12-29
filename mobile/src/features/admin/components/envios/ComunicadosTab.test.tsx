import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { showToast } from '../../../../shared/store/toastStore'
import { useAuthStore } from '../../../auth/store/authStore'
import * as api from '../../api/envios/comunicados'
import { useComunicadoDraftStore } from '../../store/comunicadoDraftStore'
import { ComunicadosTab } from './ComunicadosTab'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/envios/comunicados')

const old: api.ComunicadoEnvio = { id: 'e1', author: null, via_vps: true, text: 'Antigo', all: true, recipients: 142, sent: 142, failed: [], started_at: '2026-12-14T12:00:00Z', finished_at: '2026-12-14T12:00:05Z' }
const overview = (over: Partial<api.ComunicadosOverview> = {}): api.ComunicadosOverview => ({ accounts: 142, sending: null, history: [old], ...over })
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(async () => {
  jest.clearAllMocks()
  await act(async () => useAuthStore.setState({ user: { id: 'eu' } as never }))
  await act(async () => useAuthStore.setState({ user: { id: 'outra' } as never }))
  jest.mocked(api.fetchComunicados).mockResolvedValue(overview())
  jest.mocked(api.fetchComunicadoProgress).mockResolvedValue(null)
  jest.mocked(api.sendComunicadoTest).mockResolvedValue({ sent: 1, failed: [] })
})

/** Escreve, manda só para si e abre a confirmação de todas as contas. */
async function askAll(): Promise<void> {
  await render(<ComunicadosTab />)
  await screen.findByText('Mandar para todas as contas (142)')
  await fireEvent.changeText(screen.getByLabelText('1. Escreva o texto'), 'Oi, gente')
  await fireEvent.press(button('Mandar só para mim'))
  await screen.findByText('Chegou na sua DM. Confira lá como ficou.')
  await fireEvent.press(button('Mandar para todas as contas (142)'))
}

describe('ComunicadosTab', () => {
  it('só libera depois do teste; mudou o texto, trava de novo', async () => {
    await askAll()
    await fireEvent.press(button('Cancelar'))
    await fireEvent.changeText(screen.getByLabelText('1. Escreva o texto'), 'Oi, gente!')
    expect(screen.getByText('Você mudou o texto depois do teste: mande para você de novo.')).toBeOnTheScreen()
    expect(button('Mandar para todas as contas (142)')).toBeDisabled()
  })

  it('todas as contas pede o número digitado e manda com ele', async () => {
    jest.mocked(api.sendComunicado).mockResolvedValue({ sent: 141, failed: ['x'] })
    await askAll()
    expect(button('Mandar para 142 contas')).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Para confirmar, digite 142'), '142')
    await fireEvent.press(button('Mandar para 142 contas'))
    expect(api.sendComunicado).toHaveBeenCalledWith({ text: 'Oi, gente', all: true, to: [], confirm_repeat: false, expected: 142 })
    expect(await screen.findByText('Pronto: 141 contas receberam.')).toBeOnTheScreen()
    await fireEvent.press(button('Mandar de novo só para quem faltou (1)'))
    expect(api.sendComunicado).toHaveBeenLastCalledWith(expect.objectContaining({ all: false, to: ['x'] }))
  })

  it('a resposta se perdeu mas o envio saiu: mostra o resultado, sem dizer que falhou', async () => {
    jest.mocked(api.sendComunicado).mockRejectedValue(new ApiError(0, 'Request timed out'))
    await askAll()
    jest.mocked(api.fetchComunicados).mockResolvedValue(overview({ history: [{ ...old, id: 'e2', text: 'Oi, gente' }, old] }))
    await fireEvent.changeText(screen.getByLabelText('Para confirmar, digite 142'), '142')
    await fireEvent.press(button('Mandar para 142 contas'))
    expect(await screen.findByText('Pronto: 142 contas receberam.')).toBeOnTheScreen()
    expect(showToast).not.toHaveBeenCalledWith(expect.anything(), 'error')
  })

  it('texto repetido há pouco: o servidor pede outra confirmação', async () => {
    jest.mocked(api.sendComunicado).mockRejectedValueOnce(new ApiError(409, 'x', 'repeated')).mockResolvedValueOnce({ sent: 142, failed: [] })
    await askAll()
    await fireEvent.changeText(screen.getByLabelText('Para confirmar, digite 142'), '142')
    await fireEvent.press(button('Mandar para 142 contas'))
    expect(await screen.findByText('Mandar de novo para todas as contas?')).toBeOnTheScreen()
    await fireEvent.press(button('Mandar de novo'))
    expect(api.sendComunicado).toHaveBeenLastCalledWith(expect.objectContaining({ confirm_repeat: true, expected: 142 }))
  })

  it('sair para conferir a DM não perde o texto; trocar de conta perde', async () => {
    await askAll()
    await screen.unmount()
    await render(<ComunicadosTab />)
    expect(screen.getByLabelText('1. Escreva o texto')).toHaveDisplayValue('Oi, gente')
    expect(screen.getByText('Chegou na sua DM. Confira lá como ficou.')).toBeOnTheScreen()
    await act(async () => useAuthStore.setState({ user: { id: 'terceira' } as never }))
    expect(useComunicadoDraftStore.getState().draft.text).toBe('')
  })

  it('algumas pessoas: busca, escolhe e a confirmação diz os nomes', async () => {
    jest.mocked(api.searchComunicadoAccounts).mockResolvedValue([{ id: 'b', username: 'bia', display_name: 'Bia', avatar_url: '' }])
    await askAll()
    await fireEvent.press(button('Cancelar'))
    await fireEvent.press(screen.getByRole('radio', { name: 'Algumas pessoas' }))
    expect(screen.getByText('Escolha pelo menos uma pessoa.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Nome ou usuário'), 'bi')
    await fireEvent.press(await screen.findByRole('button', { name: 'Bia, @bia' }))
    await fireEvent.press(button('Mandar para 1 pessoa'))
    expect(screen.getByText('Vai para a DM de Bia, com notificação.')).toBeOnTheScreen()
  })

  it('outra pessoa do time está mandando: mostra o andamento e trava', async () => {
    jest.mocked(api.fetchComunicados).mockResolvedValue(overview({ sending: { id: 'z', all: true, test: false, recipients: 142, sent: 70, failed: 1, started_at: '' } }))
    await render(<ComunicadosTab />)
    expect(await screen.findByText('Enviando: 71 de 142')).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByText('Tem um envio em andamento. Espere terminar.')).toBeOnTheScreen())
  })
})

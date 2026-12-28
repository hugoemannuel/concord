import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { showToast } from '../../../shared/store/toastStore'
import * as moderacao from '../../moderacao/api/moderacao'
import * as api from '../api/reports'
import { useSalinhaReportsStore } from '../store/salinhaReportsStore'
import { SalinhaReportsQueue } from './SalinhaReportsQueue'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../api/reports')
jest.mock('../../moderacao/api/moderacao')

const report = {
  id: 'r1',
  target_type: 'profile',
  destination: 'salinha',
  status: 'open',
  category: 'inappropriate_info',
  details: '',
  reporter_id: 'u1',
  reporter_name: 'Ana',
  reported_user_id: 'u2',
  reported_name: 'Bia',
  reported_username: 'bia',
  evidence_snapshot: { profile: { user_id: 'u2', username: 'bia', display_name: 'Bia', bio: 'texto ruim' } },
  resolution_note: '',
  created_at: '2026-12-14T12:00:00Z'
} as api.ReportItem

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  useSalinhaReportsStore.setState(useSalinhaReportsStore.getInitialState(), true)
  jest.mocked(api.fetchSalinhaReports).mockResolvedValue([report])
  jest.mocked(api.fetchSalinhaSummary).mockResolvedValue({ can_manage: true, open_count: 1 })
})

async function open(): Promise<void> {
  await render(<SalinhaReportsQueue />)
  await screen.findByText('texto ruim')
}

describe('SalinhaReportsQueue', () => {
  it('troca de aba busca o filtro novo e esconde a fila do anterior até chegar', async () => {
    await open()
    let answer = (_: api.ReportItem[]): void => {}
    jest.mocked(api.fetchSalinhaReports).mockReturnValueOnce(new Promise((r) => (answer = r)))
    await fireEvent.press(screen.getByRole('tab', { name: 'Resolvidas' }))
    expect(api.fetchSalinhaReports).toHaveBeenLastCalledWith({ status: 'resolved', target_type: undefined })
    expect(screen.queryByText('texto ruim')).toBeNull()
    await act(async () => answer([]))
    expect(screen.getByText('Nenhuma denúncia encontrada.')).toBeOnTheScreen()
  })

  it('suspender mostra em quem cai e só vai depois de confirmar na folha', async () => {
    jest.mocked(moderacao.suspendAccount).mockResolvedValue(undefined)
    await open()
    await fireEvent.press(button('Suspender'))
    expect(screen.getByText('Conta: Bia (@bia)')).toBeOnTheScreen()
    expect(moderacao.suspendAccount).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('radio', { name: '30 dias' }))
    const [, send] = screen.getAllByRole('button', { name: 'Suspender' })
    await fireEvent.press(send)
    expect(moderacao.suspendAccount).toHaveBeenCalledWith('r1', 30, expect.any(String))
    await waitFor(() => expect(screen.queryByText('Conta: Bia (@bia)')).toBeNull())
    expect(showToast).toHaveBeenCalledWith('Conta suspensa.')
  })

  it('avisar: trocar o motivo troca a mensagem pronta, mas nunca a que a pessoa do time escreveu', async () => {
    jest.mocked(moderacao.sendNotice).mockResolvedValue(undefined)
    await open()
    await fireEvent.press(button('Avisar a pessoa'))
    expect(screen.getByText('Conta: Bia (@bia)')).toBeOnTheScreen()
    const message = () => screen.getByLabelText('Mensagem para a pessoa (pode editar)')
    const pick = async (from: string, to: string) => {
      await fireEvent.press(button(`Motivo (já traz uma mensagem pronta): ${from}`))
      await fireEvent.press(screen.getByRole('radio', { name: to }))
    }
    await pick('Apologia à violência ou a assassinos', 'Discurso de ódio')
    expect(message().props.value).toMatch(/ataca ou diminui um grupo/)
    await fireEvent.changeText(message(), 'Troque a bio, por favor.')
    await pick('Discurso de ódio', 'Apologia à violência ou a assassinos')
    expect(message().props.value).toBe('Troque a bio, por favor.')
    await fireEvent.press(screen.getByRole('radio', { name: '7 dias' }))
    await fireEvent.press(button('Enviar aviso'))
    expect(moderacao.sendNotice).toHaveBeenCalledWith('r1', { rule: 'violencia', items: ['bio'], days: 7, text: 'Troque a bio, por favor.' })
  })

  it('falhou: a folha continua aberta com o motivo', async () => {
    jest.mocked(moderacao.cleanProfile).mockRejectedValue(new Error('rede'))
    await open()
    await fireEvent.press(button('Remover do perfil'))
    expect(screen.getByRole('checkbox', { name: 'Bio' })).toBeChecked()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Remover do perfil' })[1])
    expect(moderacao.cleanProfile).toHaveBeenCalledWith('r1', ['bio'])
    expect(await screen.findByText('Não foi possível concluir. Tente de novo.')).toBeOnTheScreen()
  })

  it('banir apagando um servidor exige marcar que leu o que some', async () => {
    jest.mocked(moderacao.fetchCase).mockResolvedValue({ events: [], punishment: null, protected: false, servers: [{ id: 's1', name: 'Clube', members: 4, candidates: [] }] })
    jest.mocked(moderacao.banAccount).mockResolvedValue(undefined)
    await open()
    await fireEvent.press(button('Banir'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Clube: Manter como está' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Apagar o servidor' }))
    await fireEvent.press(button('Banir conta'))
    expect(screen.getByText('Confirme que quer apagar o servidor de vez.')).toBeOnTheScreen()
    expect(moderacao.banAccount).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('checkbox', { name: /^Apagar de vez: Clube\./ }))
    await fireEvent.press(button('Banir conta'))
    expect(moderacao.banAccount).toHaveBeenCalledWith('r1', expect.objectContaining({ confirm_delete: true, servers: [{ server_id: 's1', action: 'apagar', new_owner_id: '' }] }))
  })

  it('reativar a conta pede confirmação com o nome', async () => {
    jest.mocked(api.fetchSalinhaReports).mockResolvedValue([{ ...report, status: 'resolved', punishment: 'suspensao' }])
    jest.mocked(moderacao.reactivateAccount).mockResolvedValue(undefined)
    await open()
    await fireEvent.press(button('Reativar conta'))
    expect(screen.getByText(/Conta: Bia \(@bia\)/)).toBeOnTheScreen()
    expect(moderacao.reactivateAccount).not.toHaveBeenCalled()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Reativar conta' })[1])
    expect(moderacao.reactivateAccount).toHaveBeenCalledWith('r1')
  })

  it('não carregou: diz e deixa tentar de novo', async () => {
    jest.mocked(api.fetchSalinhaReports).mockRejectedValueOnce(new Error('rede'))
    await render(<SalinhaReportsQueue />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('texto ruim')).toBeOnTheScreen()
  })
})

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { listServerRecords, withdrawRecord } from '../../../conduta/api/conduta'
import { useConductRecordsStore } from '../../../conduta/store/conductRecordsStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { listBans, unbanMember } from '../../api/servers'
import { BansSection } from './BansSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../conduta/api/conduta', () => ({ listServerRecords: jest.fn(), withdrawRecord: jest.fn() }))
jest.mock('../../../conduta/hooks/useProofUrl', () => ({ useProofUrl: () => ({ status: 'failed' }) }))
jest.mock('../../api/servers', () => ({ listBans: jest.fn(), unbanMember: jest.fn().mockResolvedValue(undefined) }))

const record = { id: 'r1', user_id: 'ze', username: 'ze', display_name: 'Zé', action: 'ban' as const, reason: 'Ofendeu geral', created_at: '2026-12-14T15:00:00Z', hidden: true, proof_ids: ['p1'] }
const ban = { server_id: 's1', user_id: 'ze', username: 'ze', display_name: 'Zé', reason: 'spam' }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useConductRecordsStore.setState({ byServer: {} })
  jest.mocked(listServerRecords).mockResolvedValue([])
  jest.mocked(withdrawRecord).mockResolvedValue(undefined)
})

describe('BansSection', () => {
  it('lista com o motivo; desbanir tira da lista', async () => {
    jest.mocked(listBans).mockResolvedValue([ban, { ...ban, user_id: 'lu', username: 'lu', display_name: '', reason: null }])
    await render(<BansSection serverId="s1" />)
    expect(await screen.findByText('Motivo: spam')).toBeOnTheScreen()
    expect(screen.getByText('Sem motivo informado')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Desbanir Zé' }))
    await waitFor(() => expect(screen.queryByText('Zé')).toBeNull())
    expect(unbanMember).toHaveBeenCalledWith('s1', 'ze')
    expect(useToastStore.getState().current?.text).toBe('Zé foi desbanido(a).')
  })

  it('com registro de má conduta: desbanir pergunta e pode retirar o registro junto', async () => {
    jest.mocked(listBans).mockResolvedValue([ban])
    jest.mocked(listServerRecords).mockResolvedValue([record])
    await render(<BansSection serverId="s1" />)
    expect(await screen.findByText('Com registro de má conduta')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Desbanir Zé' }))
    expect(unbanMember).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Desbanir e retirar' }))
    await waitFor(() => expect(withdrawRecord).toHaveBeenCalledWith('s1', 'r1'))
    expect(unbanMember).toHaveBeenCalledWith('s1', 'ze')
    expect(await screen.findByText('Nenhum registro de má conduta feito por este servidor.')).toBeOnTheScreen()
  })

  it('registros do servidor: quem, o motivo e a prova; Retirar confirma antes', async () => {
    jest.mocked(listBans).mockResolvedValue([])
    jest.mocked(listServerRecords).mockRejectedValueOnce(new Error('x')).mockResolvedValue([record])
    await render(<BansSection serverId="s1" />)
    await screen.findByText('Não foi possível carregar os registros.')
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Banimento · 14/12/2026 · ocultado pelo time da Salinha')).toBeOnTheScreen()
    expect(screen.getByText('Ofendeu geral')).toBeOnTheScreen()
    expect(screen.getByLabelText('Prova 1: não foi possível abrir')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Retirar o registro de Zé' }))
    expect(withdrawRecord).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Retirar' }))
    await waitFor(() => expect(withdrawRecord).toHaveBeenCalledWith('s1', 'r1'))
    expect(useToastStore.getState().current?.text).toBe('Registro retirado.')
  })

  it('ninguém banido', async () => {
    jest.mocked(listBans).mockResolvedValue([])
    await render(<BansSection serverId="s1" />)
    expect(await screen.findByText('Ninguém está banido deste servidor.')).toBeOnTheScreen()
  })

  it('falhou ao carregar: tentar de novo busca outra vez; falha ao desbanir avisa', async () => {
    jest.mocked(listBans).mockRejectedValueOnce(new Error('x')).mockResolvedValue([ban])
    jest.mocked(unbanMember).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'missing_permission' }))
    await render(<BansSection serverId="s1" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Desbanir Zé' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Você não tem permissão para isso.'))
  })
})

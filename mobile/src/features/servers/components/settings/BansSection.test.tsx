import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { listBans, unbanMember } from '../../api/servers'
import { BansSection } from './BansSection'

jest.mock('../../api/servers', () => ({ listBans: jest.fn(), unbanMember: jest.fn().mockResolvedValue(undefined) }))

const ban = { server_id: 's1', user_id: 'ze', username: 'ze', display_name: 'Zé', reason: 'spam' }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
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

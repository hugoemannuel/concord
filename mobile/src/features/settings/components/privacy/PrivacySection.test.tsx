import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { useFriendsStore } from '../../../friends/store/friendsStore'
import { getPrivacy, updatePrivacy } from '../../../profile/api/users'
import { blockedLabel, PrivacySection } from './PrivacySection'

jest.mock('expo-secure-store')
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../../../agegate/components/AgeGateSettings', () => ({ AgeGateSettings: () => null }))
jest.mock('../../../profile/api/users', () => ({ getPrivacy: jest.fn(), updatePrivacy: jest.fn() }))

const base = { friend_request_policy: 'everyone' as const, allow_server_dms: true }

describe('PrivacySection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useFriendsStore.setState({ status: 'ready', blocked: [{ id: 'b', username: 'b', display_name: 'B' }] } as never)
    jest.mocked(getPrivacy).mockResolvedValue(base)
  })

  it('troca a política e salva na hora', async () => {
    jest.mocked(updatePrivacy).mockImplementation(async (p) => p)
    await render(<PrivacySection />)
    await fireEvent.press(await screen.findByRole('radio', { name: 'Ninguém' }))
    expect(updatePrivacy).toHaveBeenCalledWith({ ...base, friend_request_policy: 'nobody' })
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Ninguém' })).toBeChecked())
  })

  it('falha ao salvar volta ao anterior', async () => {
    jest.mocked(updatePrivacy).mockRejectedValue(new Error('Erro do servidor'))
    await render(<PrivacySection />)
    await fireEvent(await screen.findByLabelText('Permitir DMs de membros de servidores'), 'valueChange', false)
    await waitFor(() => expect(screen.getByLabelText('Permitir DMs de membros de servidores').props.value).toBe(true))
  })

  it('não carregou: diz e deixa tentar de novo, sem girar para sempre', async () => {
    jest.mocked(getPrivacy).mockRejectedValueOnce(new Error('sem rede'))
    await render(<PrivacySection />)
    expect(await screen.findByText('Não foi possível carregar a privacidade.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('radio', { name: 'Ninguém' })).toBeOnTheScreen()
    expect(getPrivacy).toHaveBeenCalledTimes(2)
  })

  it('conta o que as estatísticas das calls mandam (o mesmo texto do desktop)', async () => {
    await render(<PrivacySection />)
    expect(await screen.findByText('Estatísticas das calls e lives')).toBeOnTheScreen()
  })

  it('bloqueados: conta e abre a aba', async () => {
    await render(<PrivacySection />)
    expect(await screen.findByText('1 usuário bloqueado.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver bloqueados' }))
    expect(router.push).toHaveBeenCalledWith({ pathname: '/amigos', params: { aba: 'bloqueados' } })
    expect(blockedLabel(0)).toBe('Você não bloqueou ninguém.')
    expect(blockedLabel(3)).toBe('3 usuários bloqueados.')
  })
})

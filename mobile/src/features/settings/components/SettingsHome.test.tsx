import { StyleSheet } from 'react-native'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { useAuthStore } from '../../auth/store/authStore'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { creditsView } from '../../creditos/components/creditosFixtures'
import { useCreditosStore } from '../../creditos/store/creditosStore'
import { SettingsHome } from './SettingsHome'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../../creditos/api/creditos', () => ({ fetchCredits: jest.fn() }))
jest.mock('../../riot/api/riot', () => ({ fetchRiotAccount: jest.fn() }))
jest.mock('../../jogos/api/dota', () => ({ fetchDotaAccount: jest.fn() }))
jest.mock('../../jogos/api/cs2', () => ({ fetchCS2Account: jest.fn() }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
import { fetchCredits } from '../../creditos/api/creditos'
import { fetchRiotAccount } from '../../riot/api/riot'
import { fetchCS2Account } from '../../jogos/api/cs2'
import { fetchDotaAccount } from '../../jogos/api/dota'
import { resetGameAccounts, useCS2Store } from '../../jogos/store/contasDeJogo'

const user = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' }
const props = { onBack: () => {}, onOpenSection: () => {} }

describe('SettingsHome', () => {
  beforeEach(() => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn', accessToken: 'a', refreshToken: 'r', user })
    useCreditosStore.getState().reset()
    jest.mocked(fetchCredits).mockResolvedValue(creditsView({ enabled: false, balance_cents: 0 }))
    resetGameAccounts()
    jest.mocked(fetchRiotAccount).mockResolvedValue({ enabled: false, linked: false, riot_id: '', platform: '', platforms: [] })
    jest.mocked(fetchDotaAccount).mockResolvedValue({ enabled: false, linked: false, account_id: 0, name: '' })
    jest.mocked(fetchCS2Account).mockResolvedValue({ enabled: false, linked: false, nickname: '' })
  })

  it('Pontos e Contas de jogo só aparecem quando o servidor liga', async () => {
    jest.mocked(fetchRiotAccount).mockResolvedValue({ enabled: true, linked: false, riot_id: '', platform: '', platforms: ['br1'] })
    await render(<SettingsHome {...props} />)
    expect(await screen.findByRole('button', { name: 'Contas de jogo' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Pontos' })).toBeNull()
  })

  it('Contas de jogo aparece mesmo com só o Dota 2 ou só o CS2 ligado', async () => {
    jest.mocked(fetchDotaAccount).mockResolvedValue({ enabled: true, linked: false, account_id: 0, name: '' })
    await render(<SettingsHome {...props} />)
    expect(await screen.findByRole('button', { name: 'Contas de jogo' })).toBeOnTheScreen()
    await act(async () => resetGameAccounts())
    expect(screen.queryByRole('button', { name: 'Contas de jogo' })).toBeNull()
    await act(async () => useCS2Store.setState({ view: { enabled: true, linked: false, nickname: '' } }))
    expect(screen.getByRole('button', { name: 'Contas de jogo' })).toBeOnTheScreen()
  })

  it('lista as seções por grupo e abre a escolhida', async () => {
    const onOpenSection = jest.fn()
    await render(<SettingsHome {...props} onOpenSection={onOpenSection} />)
    expect(screen.getByText('Configurações de usuário')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Minha conta' }))
    expect(onOpenSection).toHaveBeenCalledWith('account')
  })

  it('Voz e áudio fica nas configurações do aplicativo, antes de Notificações', async () => {
    const onOpenSection = jest.fn()
    await render(<SettingsHome {...props} onOpenSection={onOpenSection} />)
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)
    expect(names.indexOf('Voz e áudio')).toBeLessThan(names.indexOf('Notificações'))
    await fireEvent.press(screen.getByRole('button', { name: 'Voz e áudio' }))
    expect(onOpenSection).toHaveBeenCalledWith('voice')
  })

  it('o nome no topo abre os perfis', async () => {
    const onOpenSection = jest.fn()
    await render(<SettingsHome {...props} onOpenSection={onOpenSection} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ana. Editar perfis' }))
    expect(onOpenSection).toHaveBeenCalledWith('profiles')
  })

  it('a busca acha a seção pelo que tem dentro e diz quando não acha', async () => {
    await render(<SettingsHome {...props} />)
    await fireEvent.changeText(screen.getByLabelText('Buscar nas configurações'), 'microfone')
    expect(screen.getByRole('button', { name: 'Voz e áudio' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Minha conta' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Buscar nas configurações'), 'xyz ')
    expect(screen.getByText('Nada encontrado para “xyz”.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(screen.getByRole('button', { name: 'Minha conta' })).toBeOnTheScreen()
  })

  it('Central de Ajuda abre no navegador', async () => {
    const open = jest.mocked(openBrowserAsync)
    await render(<SettingsHome {...props} />)
    await fireEvent.press(screen.getByRole('link', { name: 'Central de Ajuda' }))
    expect(open).toHaveBeenCalledWith('https://salinha.bhrx.com.br/ajuda/', expect.anything())
  })

  it('o voltar chama onBack', async () => {
    const onBack = jest.fn()
    await render(<SettingsHome {...props} onBack={onBack} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('Sair avisa o servidor e encerra a sessão local', async () => {
    const logout = jest.fn().mockResolvedValue(undefined)
    await render(<SettingsHome {...props} logout={logout} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
    expect(logout).toHaveBeenCalled()
  })

  it('Sair encerra a sessão local mesmo se o servidor estiver fora', async () => {
    await render(<SettingsHome {...props} logout={jest.fn().mockRejectedValue(new Error('offline'))} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
  })

  it('Sair tira o aparelho do push e sai da chamada antes de encerrar a sessão', async () => {
    const order: string[] = []
    const forgetPush = jest.fn(async () => void order.push(`push:${useAuthStore.getState().status}`))
    const leaveCall = jest.fn(async () => void order.push(`call:${useAuthStore.getState().status}`))
    await render(<SettingsHome {...props} logout={async () => {}} forgetPush={forgetPush} leaveCall={leaveCall} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
    expect(order).toEqual(['call:signedIn', 'push:signedIn'])
  })

  it('falha ao tirar o push ou sair da chamada não impede de sair da conta', async () => {
    await render(
      <SettingsHome {...props} logout={async () => {}} forgetPush={jest.fn().mockRejectedValue(new Error('x'))} leaveCall={jest.fn().mockRejectedValue(new Error('y'))} />
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
  })

  it('a Área do time só aparece para quem é do time, e abre a área', async () => {
    useAvisosStore.setState({ canManage: false })
    const view = await render(<SettingsHome {...props} />)
    expect(screen.queryByText('Área do time')).toBeNull()
    await view.unmount()

    useAvisosStore.setState({ canManage: true })
    await render(<SettingsHome {...props} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Área do time' }))
    expect(mockPush).toHaveBeenCalledWith('/time')
  })
})

describe('SettingsHome: estilo do nome (#1040)', () => {
  it('o topo mostra o meu nome com o meu estilo', async () => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn', user: { ...user, name_style: { effect: 'solid', colors: ['#00ff00'] } } })
    await render(<SettingsHome {...props} />)
    expect(StyleSheet.flatten(screen.getByText('Ana').props.style).color).toBe('#00ff00')
  })
})

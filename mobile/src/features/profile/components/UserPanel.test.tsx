import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { UserPanel } from './UserPanel'

jest.mock('expo-secure-store')

const user = { id: 'u1', username: 'ana_mobile', display_name: 'Ana Mobile', email: 'a@b.co' }

describe('UserPanel', () => {
  beforeEach(() => useAuthStore.setState({ ...useAuthStore.getInitialState(), user }))

  it('mostra o nome, o usuário, o microfone e o fone', async () => {
    await render(<UserPanel onOpenSettings={() => {}} />)
    expect(screen.getByText('Ana Mobile')).toBeOnTheScreen()
    expect(screen.getByText('@ana_mobile')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Silenciar microfone' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ensurdecer' })).toBeOnTheScreen()
  })

  // Pedido do teste do APK de prod: tocar na foto do painel de baixo não fazia nada.
  it('tocar na foto ou no nome abre o meu perfil', async () => {
    const onOpenProfile = jest.fn()
    await render(<UserPanel onOpenSettings={() => {}} onOpenProfile={onOpenProfile} />)
    await fireEvent.press(screen.getByText('Ana Mobile'))
    await fireEvent.press(screen.getByText('A'))
    expect(onOpenProfile).toHaveBeenCalledTimes(2)
    expect(onOpenProfile).toHaveBeenCalledWith('u1')
  })

  // Como no desktop: a bolinha do meu status na foto (invisível fica cinza, como os outros me veem).
  it('mostra o meu status', async () => {
    useAuthStore.setState({ user: { ...user, status: 'dnd' } })
    await render(<UserPanel onOpenSettings={() => {}} onOpenProfile={() => {}} />)
    expect(screen.getByRole('button', { name: 'Ana Mobile, Não perturbe' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Não perturbe')).toBeOnTheScreen()
  })

  it('o toque no perfil tem pelo menos 44 dp de altura', async () => {
    await render(<UserPanel onOpenSettings={() => {}} onOpenProfile={() => {}} />)
    expect(screen.getByRole('button', { name: 'Ana Mobile, Online' })).toHaveStyle({ minHeight: 44 })
  })

  it('sem onOpenProfile o nome não é um botão', async () => {
    await render(<UserPanel onOpenSettings={() => {}} />)
    expect(screen.queryByRole('button', { name: /Ana Mobile/ })).toBeNull()
  })

  it('a engrenagem abre as configurações', async () => {
    const onOpenSettings = jest.fn()
    await render(<UserPanel onOpenSettings={onOpenSettings} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Configurações' }))
    expect(onOpenSettings).toHaveBeenCalled()
  })

  it('sem usuário carregado ainda: não quebra e mantém os botões', async () => {
    useAuthStore.setState({ user: null })
    await render(<UserPanel onOpenSettings={() => {}} />)
    expect(screen.getByRole('button', { name: 'Configurações' })).toBeOnTheScreen()
  })

  it('a minha foto em GIF anima no painel de baixo (como no desktop)', async () => {
    useAuthStore.setState({ user: { ...user, avatar_url: '/avatars/a_ana.gif' } })
    await render(<UserPanel onOpenSettings={() => {}} />)
    expect(screen.getByLabelText('Foto de Ana Mobile').props.source.uri).toMatch(/a_ana\.gif$/)
  })
})

describe('UserPanel: moldura (#482)', () => {
  it('a minha moldura aparece e anima no painel de baixo, como na barra do desktop', async () => {
    useAuthStore.setState({ user: { ...user, avatar_decoration_url: '/api/profile-media/a_d' } })
    await render(<UserPanel onOpenSettings={() => {}} />)
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true }).props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_d' })
  })
})

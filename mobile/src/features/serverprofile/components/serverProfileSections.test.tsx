import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore, type User } from '../../auth/store/authStore'
import { createReport } from '../../reports/api/reports'
import { useServersStore } from '../../servers/store/serversStore'
import { getMemberGames, getMyServerTags, getServerCard, updateServerProfile, type ServerArt, type ServerCard, type ServerProfile } from '../api/serverProfile'
import { chooseMyTag, pickAndUpload } from '../lib/draftRequests'
import { useServerCardStore } from '../store/serverCardStore'
import { BannerPicker } from './BannerPicker'
import { GamesField } from './GamesField'
import { LookSection } from './LookSection'
import { MyServerTagPicker } from './MyServerTagPicker'
import { ServerCardView } from './ServerCardView'
import { ServerProfileHost } from './ServerProfileHost'
import { TagSection } from './TagSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../api/serverProfile', () => ({ getServerCard: jest.fn(), updateServerProfile: jest.fn(), getMemberGames: jest.fn(), getMyServerTags: jest.fn() }))
jest.mock('../lib/draftRequests', () => ({ ...jest.requireActual('../lib/draftRequests'), chooseMyTag: jest.fn(), pickAndUpload: jest.fn() }))
jest.mock('../../serverlevel/hooks/useServerLevelLive', () => ({ useServerLevelLive: jest.fn() }))
jest.mock('../../joinrequests/components/JoinRequestAction', () => ({ JoinRequestAction: () => null }))
jest.mock('../../reports/api/reports', () => ({ createReport: jest.fn().mockResolvedValue({ id: 'r1' }) }))

const NONE: ServerArt = { preset: '', image: '' }
const tag = { server_id: 's1', name: 'ABC', badge: 'coroa', color: '#ff0000' }
const profile = (over: Partial<ServerProfile> = {}): ServerProfile => ({ banner: NONE, strip: NONE, traits: [], description: '', games: [], private: false, theme: { starter: '', image: '', dim: 50 }, tag: null, ...over })
const card = (over: Partial<ServerProfile> = {}): ServerCard => ({ server_id: 's1', locked: false, name: 'Salão', member_count: 3, online_count: 1, is_member: true, profile: profile(over) })
const flush = (): Promise<void> => act(async () => {})

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.com' } as User })
  jest.mocked(updateServerProfile).mockImplementation((_, patch) => Promise.resolve(card(patch as Partial<ServerProfile>)))
  jest.mocked(getMemberGames).mockResolvedValue([])
})

describe('BannerPicker', () => {
  it('escolher um degradê da paleta tira a imagem e as cores próprias', async () => {
    const onChange = jest.fn()
    await render(<BannerPicker serverId="s1" value={{ preset: '', image: '', colors: ['#111111'] }} onChange={onChange} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Rosa' }))
    expect(onChange).toHaveBeenCalledWith({ preset: 'rosa', image: '' })
  })

  it('degradê próprio: acrescentar cor e mudar a direção', async () => {
    const onChange = jest.fn()
    const value = { preset: '', image: '', colors: ['#111111', '#222222'], angle: 77 }
    await render(<BannerPicker serverId="s1" value={value} onChange={onChange} />)
    expect(screen.getByLabelText('Cor 1 (#111111)')).toBeSelected()
    await fireEvent.press(screen.getByLabelText('Cor 2 (#222222)'))
    expect(screen.getByLabelText('Cor 2 (#222222)')).toBeSelected()
    await fireEvent.press(screen.getByRole('button', { name: 'Mais uma cor' }))
    expect(onChange.mock.calls[0][0].colors).toHaveLength(3)
    expect(screen.getByText('77°')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Para a direita' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...value, angle: 90 })
  })

  it('cor única vira a cor do banner', async () => {
    const onChange = jest.fn()
    await render(<BannerPicker serverId="s1" value={NONE} onChange={onChange} />)
    await fireEvent.press(screen.getByText('Cor única'))
    expect(onChange.mock.calls[0][0].colors).toHaveLength(1)
  })

  it('GIF no banner: fica dito que ele se mexe', async () => {
    jest.mocked(pickAndUpload).mockResolvedValue({ url: '/gif', animated: true })
    const onChange = jest.fn()
    await render(<BannerPicker serverId="s1" value={NONE} onChange={onChange} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar imagem' }))
    await flush()
    expect(pickAndUpload).toHaveBeenCalledWith('s1', 'banner')
    expect(onChange).toHaveBeenCalledWith({ preset: '', image: '/gif', animated: true })
  })
})

describe('GamesField', () => {
  it('busca, escolhe e diz quando não achou', async () => {
    jest.mocked(getMemberGames).mockResolvedValue([{ name: 'Jogo Raro' }])
    const onChange = jest.fn()
    await render(<GamesField serverId="s1" selected={[]} onChange={onChange} />)
    await flush()
    await fireEvent.changeText(screen.getByLabelText('Buscar um jogo'), 'zzzqqq')
    expect(screen.getByText('Nenhum jogo com esse nome.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Buscar um jogo'), '')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Jogo Raro' }))
    expect(onChange).toHaveBeenCalledWith([{ name: 'Jogo Raro' }])
  })
})

describe('ServerCardView', () => {
  it('mostra o perfil completo', async () => {
    await render(<ServerCardView card={card({ description: 'Oi', traits: [{ emoji: '🎮', text: 'Jogos' }], games: [{ name: 'Xadrez' }], tag })} />)
    for (const text of ['Salão', 'Oi', 'Xadrez']) expect(screen.getByText(text)).toBeOnTheScreen()
    expect(screen.getByLabelText('Traços do servidor')).toBeOnTheScreen()
  })

  it('privado não revela o nome', async () => {
    await render(<ServerCardView card={{ ...card(), locked: true, profile: undefined }} />)
    expect(screen.queryByText('Salão')).toBeNull()
    expect(screen.getByText('Servidor privado')).toBeOnTheScreen()
  })
})

describe('ServerProfileHost', () => {
  it('abre o cartão pedido; erro de rede aparece como privado', async () => {
    jest.mocked(getServerCard).mockResolvedValueOnce(card()).mockRejectedValueOnce(new Error('x'))
    await render(<ServerProfileHost />)
    expect(screen.queryByText('Perfil do servidor')).toBeNull()
    await act(async () => useServerCardStore.getState().open('s1'))
    expect(screen.getByText('Salão')).toBeOnTheScreen()
    await act(async () => useServerCardStore.getState().open('s2'))
    expect(screen.getByText('Servidor privado')).toBeOnTheScreen()
    await act(async () => useServerCardStore.getState().close())
  })
})

describe('denunciar a aparência do servidor', () => {
  const label = 'Denunciar imagem, capa ou nome'
  const openCard = async (over: Partial<ServerCard> = {}): Promise<void> => {
    jest.mocked(getServerCard).mockResolvedValue({ ...card(), ...over })
    await render(<ServerProfileHost />)
    await act(async () => useServerCardStore.getState().open('s1'))
  }
  afterEach(() => act(async () => useServerCardStore.getState().close()))

  it('do cartão vai para a denúncia, que segue para a equipe', async () => {
    useServersStore.setState({ servers: [{ id: 's1', name: 'Salão', owner_id: 'outro' }] })
    await openCard()
    await fireEvent.press(screen.getByRole('menuitem', { name: label }))
    expect(screen.queryByText('Perfil do servidor')).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: 'Nome inapropriado' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }))
    await flush()
    expect(createReport).toHaveBeenCalledWith(
      expect.objectContaining({ target_type: 'server', destination: 'salinha', category: 'server_name', server_id: 's1' })
    )
    expect(screen.queryByText(label)).toBeNull()
  })

  it('o dono e quem vê o perfil trancado não têm o botão', async () => {
    useServersStore.setState({ servers: [{ id: 's1', name: 'Salão', owner_id: 'u1' }] })
    await openCard()
    expect(screen.getByText('Salão')).toBeOnTheScreen()
    expect(screen.queryByRole('menuitem', { name: label })).toBeNull()
    useServersStore.setState({ servers: [] })
    await openCard({ locked: true, name: undefined, profile: undefined })
    expect(screen.queryByRole('menuitem', { name: label })).toBeNull()
  })
})

describe('TagSection', () => {
  it('mudar o nome avisa que a tag sai de todos; salvar manda só a tag', async () => {
    jest.mocked(getServerCard).mockResolvedValue(card({ tag, private: true }))
    await render(<TagSection serverId="s1" />)
    await flush()
    expect(screen.queryByRole('alert')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Nome da tag'), 'X-Y')
    expect(screen.getByText(/ela sai do perfil de todos/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await flush()
    expect(updateServerProfile).toHaveBeenCalledWith('s1', { tag: expect.objectContaining({ name: 'XY', badge: 'coroa' }) })
  })

  it('sem nada mudado não há o que salvar; remover limpa o nome', async () => {
    jest.mocked(getServerCard).mockResolvedValue(card({ tag }))
    await render(<TagSection serverId="s1" />)
    await flush()
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover tag' }))
    expect(screen.getByText('sem tag')).toBeOnTheScreen()
  })
})

describe('LookSection', () => {
  it('escolhe o fundo e salva só o tema', async () => {
    jest.mocked(getServerCard).mockResolvedValue(card({ theme: { starter: '', image: '/api/server-profile-images/a', dim: 50 } }))
    await render(<LookSection serverId="s1" />)
    await flush()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover imagem' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await flush()
    expect(updateServerProfile).toHaveBeenCalledWith('s1', { theme: { starter: '', image: '', dim: 50, custom: {} } })
  })

  const open = async (theme: Partial<ServerProfile['theme']> = {}): Promise<void> => {
    jest.mocked(getServerCard).mockResolvedValue(card({ theme: { starter: '', image: '', dim: 50, ...theme } }))
    await render(<LookSection serverId="s1" />)
    await flush()
  }
  const save = async (): Promise<unknown> => {
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await flush()
    return jest.mocked(updateServerProfile).mock.lastCall?.[1].theme
  }

  it('opacidade da imagem: vai até 65%, como no computador', async () => {
    await open({ image: '/api/server-profile-images/a', dim: 0 })
    const slider = screen.getByLabelText('Opacidade')
    expect(slider.props.accessibilityValue).toEqual({ min: 0, max: 65, now: 65, text: '65%' })
    expect(screen.getByText('Vai até 65% para o texto continuar fácil de ler.')).toBeOnTheScreen()
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(await save()).toMatchObject({ dim: 38 })
  })

  it('posição e desfoque da imagem', async () => {
    await open({ image: '/api/server-profile-images/a' })
    expect(screen.getByRole('radio', { name: 'No centro' })).toBeChecked()
    expect(screen.getByText('Desligado')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'No alto, à esquerda' }))
    expect(await save()).toMatchObject({ custom: { position: 'top-left' } })
  })

  it('cores à mão: fundo, borda e texto, com o aviso de leitura e a prévia', async () => {
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Personalizar as cores' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Cor única' }))
    await fireEvent.changeText(screen.getByLabelText('Cor do fundo: código HEX'), '#808080')
    expect(screen.getByText(/O app usa um tom mais (escuro|claro) dele\./)).toBeOnTheScreen()
    const [border] = screen.getAllByRole('radio', { name: 'Escolher cor' })
    await fireEvent.press(border)
    await fireEvent.changeText(screen.getByLabelText('Cor da borda: código HEX'), '#ff8800')
    expect(screen.getByLabelText('Prévia do fundo no servidor')).toHaveStyle({ borderColor: '#ff8800' })
    expect(await save()).toMatchObject({ custom: { colors: ['#808080'], border: '#ff8800' } })
  })

  it('escolher um fundo pronto troca as cores e mantém o ajuste da imagem; Redefinir desfaz', async () => {
    const custom = { colors: ['#102040'], blur: 8 }
    await open({ image: '/api/server-profile-images/a', custom })
    await fireEvent.press(screen.getAllByRole('radio')[1])
    await fireEvent.press(screen.getByRole('button', { name: 'Redefinir' }))
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    await fireEvent.press(screen.getAllByRole('radio')[1])
    const saved = (await save()) as ServerProfile['theme']
    expect(saved.custom).toEqual({ blur: 8 })
  })

  it('Restaurar padrão tira tudo, e fica desligado quando não há o que tirar', async () => {
    await open({ starter: 'oceano', custom: { colors: ['#102040'] } })
    await fireEvent.press(screen.getByRole('button', { name: 'Restaurar padrão' }))
    expect(screen.getByRole('button', { name: 'Restaurar padrão' })).toBeDisabled()
    expect(await save()).toEqual({ starter: '', image: '', dim: 50, custom: {} })
  })

  it('mexer só na imagem não apaga as cores feitas à mão no computador', async () => {
    const theme = { starter: '', image: '/api/server-profile-images/a', dim: 50, custom: { colors: ['#102040'], blur: 8 } }
    jest.mocked(getServerCard).mockResolvedValue(card({ theme }))
    await render(<LookSection serverId="s1" />)
    await flush()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover imagem' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await flush()
    expect(updateServerProfile).toHaveBeenLastCalledWith('s1', { theme: { starter: '', image: '', dim: 50, custom: { colors: ['#102040'] } } })
  })
})

describe('MyServerTagPicker', () => {
  const option = { ...tag, server_name: 'Salão' }

  it('usar e deixar de usar a tag de um servidor', async () => {
    jest.mocked(getMyServerTags).mockResolvedValue({ current: null, options: [option] })
    jest.mocked(chooseMyTag).mockResolvedValueOnce(tag).mockResolvedValueOnce(null)
    await render(<MyServerTagPicker />)
    await flush()
    const row = () => screen.getByRole('button', { name: 'Salão, tag ABC' })
    await fireEvent.press(row())
    await flush()
    expect(chooseMyTag).toHaveBeenLastCalledWith('s1')
    expect(row()).toBeSelected()
    await fireEvent.press(row())
    await flush()
    expect(chooseMyTag).toHaveBeenLastCalledWith(null)
  })

  it('sem tags nos servidores: explica', async () => {
    jest.mocked(getMyServerTags).mockRejectedValue(new Error('x'))
    await render(<MyServerTagPicker />)
    await flush()
    expect(screen.getByText('Nenhum dos seus servidores tem tag ainda.')).toBeOnTheScreen()
  })
})

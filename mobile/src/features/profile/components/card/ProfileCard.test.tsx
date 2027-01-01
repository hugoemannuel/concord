import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useAuthStore } from '../../../auth/store/authStore'
import { useLevelStore } from '../../../levels/store/levelStore'
import { useLevelBannerStore } from '../../../levels/store/levelBannerStore'
import { colors } from '../../../../shared/theme/tokens'
import { readSoundDuration } from '../../../expressions/lib/soundUpload'
import { patchMemberProfile } from '../../../memberProfiles/api/memberProfiles'
import { uploadServerNoteMusic } from '../../../noteMusic/api/noteMusic'
import { setMyStatusText } from '../../api/users'
import type { ProfileData } from '../../lib/profileTypes'
import { ProfileCard } from './ProfileCard'
import { fetchActivities } from '../../../activity/api/activities'

jest.mock('../../api/users', () => ({ setMyStatusText: jest.fn() }))
jest.mock('../../../memberProfiles/api/memberProfiles', () => ({ patchMemberProfile: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
jest.mock('expo-file-system', () => ({ File: jest.fn(() => ({ base64: async () => 'AAAA' })), Paths: { cache: '/cache' } }))
jest.mock('../../../expressions/lib/soundUpload', () => ({ readSoundDuration: jest.fn() }))
jest.mock('../../../noteMusic/api/noteMusic', () => ({ uploadServerNoteMusic: jest.fn() }))
jest.mock('../../../noteMusic/components/ClipPage', () => ({
  ClipPage: ({ onBridge }: { onBridge: (bridge: unknown) => void }) => {
    onBridge({ open: async () => 'Evidências', cut: async () => ({ base64: 'AQL/', mimeType: 'audio/webm', durationMs: 30_000 }) })
    return null
  }
}))

const FULL: ProfileData = {
  id: 'u1',
  username: 'ana',
  display_name: 'Ana',
  pronouns: 'ela/dela',
  status_text: 'codando',
  bio: 'Oi, sou a Ana. Veja https://github.com/ana.',
  links: [{ url: 'https://github.com/ana' }, { url: 'https://www.twitch.tv/ana' }],
  banner_color: '#112233',
  name_style: { font: 'default', effect: 'solid', colors: ['#00ffaa'] },
  profile_theme: { background: 'solid', background_colors: ['#1e1b4b'], border: 'neon', border_colors: ['#ec4899'], border_width: 3 }
}

describe('ProfileCard', () => {
  it('tocar no selo de nível toca a animação do nível (como clicar no desktop)', async () => {
    useLevelBannerStore.setState({ banner: null })
    await render(<ProfileCard profile={FULL} />)
    await act(async () => useLevelStore.setState({ levels: { u1: 23 } }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tocar a animação do nível 23' }))
    expect(useLevelBannerStore.getState().banner).toMatchObject({ level: 23, previous: 22, name: 'Ana' })
  })

  it('perfil completo: nome, usuário, pronomes, status, Sobre mim e Links', async () => {
    await render(<ProfileCard profile={FULL} status="online" />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(screen.getByText(/^ana · /)).toBeOnTheScreen()
    expect(screen.getByTestId('card-pronouns')).toHaveTextContent('ela/dela')
    expect(screen.getByTestId('card-status')).toHaveTextContent('codando')
    expect(screen.getByText(/Oi, sou a Ana/)).toBeOnTheScreen()
    expect(screen.getByRole('link', { name: 'Twitch: twitch.tv/ana' })).toBeOnTheScreen()
    expect(screen.queryByText('Sobre mim')).toBeNull()
    expect(screen.getByLabelText('Online')).toBeOnTheScreen()
  })

  it('música da nota: toca no cartão dos outros, com ou sem texto', async () => {
    const note_music = { url: '/api/note-music/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e', title: 'Evidências', duration_ms: 9_000 }
    const view = await render(<ProfileCard profile={{ ...FULL, note_music }} />)
    expect(screen.getByRole('button', { name: 'Tocar Evidências' })).toBeOnTheScreen()
    await view.rerender(<ProfileCard profile={{ ...FULL, status_text: '', note_music }} />)
    expect(screen.queryByTestId('card-status')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tocar Evidências' })).toBeOnTheScreen()
  })

  it('o tema aplica fundo e borda no cartão', async () => {
    await render(<ProfileCard profile={FULL} />)
    expect(screen.getByTestId('profile-card')).toHaveStyle({
      backgroundColor: '#1e1b4b',
      borderColor: '#ec4899',
      borderWidth: 3
    })
  })

  it('link dentro do Sobre mim é tocável e a pontuação fica de fora', async () => {
    const onOpenLink = jest.fn()
    await render(<ProfileCard profile={FULL} onOpenLink={onOpenLink} />)
    await fireEvent.press(screen.getByText('https://github.com/ana'))
    expect(onOpenLink).toHaveBeenCalledWith('https://github.com/ana')
  })

  // Review Focus 3: perfil sem nada além do básico.
  it('perfil mínimo: iniciais, fundo do app, sem seções vazias', async () => {
    await render(<ProfileCard profile={{ id: 'u2', username: 'bia', display_name: 'Bia' }} />)
    expect(screen.getByText('B')).toBeOnTheScreen()
    expect(screen.getByTestId('profile-card')).toHaveStyle({ backgroundColor: colors.bgFloating })
    expect(screen.getByTestId('card-banner-color')).toHaveStyle({ backgroundColor: colors.brand })
    expect(screen.queryByText('Sobre mim')).toBeNull()
    expect(screen.queryByText('Links')).toBeNull()
  })

  it('bio só com espaços não cria a seção', async () => {
    await render(<ProfileCard profile={{ id: 'u3', username: 'c', display_name: 'C', bio: '   ', links: [] }} />)
    expect(screen.queryByText('Sobre mim')).toBeNull()
  })

  it('tema e estilo inválidos vindos do servidor não derrubam o cartão', async () => {
    const bad = { ...FULL, profile_theme: { border: 'x', background: 'y', effect: 'z' }, name_style: { font: 1 as never, effect: null as never } }
    await render(<ProfileCard profile={bad} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
  })

  it('fica centrado com no máximo 480 dp (telas largas)', async () => {
    await render(<ProfileCard profile={FULL} />)
    expect(screen.getByTestId('profile-card-shell')).toHaveStyle({ width: '100%', maxWidth: 480, alignSelf: 'center' })
  })
})

jest.mock('../../../activity/api/activities', () => ({ fetchActivities: jest.fn(() => Promise.resolve({})) }))

describe('ProfileCard: atividade', () => {
  beforeEach(() => jest.clearAllMocks())

  it('mostra o que a pessoa está jogando e ouvindo, como o cartão do desktop', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { name: 'Valorant', kind: 'game', started_at: Date.now(), listening: { app: 'Spotify', title: 'Música boa', started_at: Date.now() } } })
    await render(<ProfileCard profile={FULL} />)
    expect(await screen.findByText('Jogando agora')).toBeOnTheScreen()
    expect(screen.getByText('Ouvindo Spotify')).toBeOnTheScreen()
  })

  it('na prévia da edição do perfil não busca a atividade', async () => {
    await render(<ProfileCard profile={FULL} preview />)
    expect(fetchActivities).not.toHaveBeenCalledWith(['u1'])
  })
})

describe('ProfileCard: edição rápida da nota', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ user: { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.co', status_text: 'oi' } })
  })

  it('no próprio cartão edita, valida limite e salva a nota global', async () => {
    jest.mocked(setMyStatusText).mockResolvedValue({ id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.co', status_text: 'nova nota' } as never)
    await render(<ProfileCard profile={{ ...FULL, status_text: '' }} noteScope={{ kind: 'global' }} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar uma nota' }))
    expect(screen.getByTestId('card-note-editor')).toBeOnTheScreen()

    const input = screen.getByLabelText('Nota')
    await fireEvent.changeText(input, 'a'.repeat(129))
    expect(screen.getByText('Até 128 caracteres.')).toBeOnTheScreen()

    await fireEvent.changeText(input, 'nova nota')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(setMyStatusText).toHaveBeenCalledWith('nova nota'))
    expect(screen.queryByTestId('card-note-editor')).toBeNull()
  })

  it('no escopo do servidor com sobrescrita mostra "Usar nota global"', async () => {
    jest.mocked(patchMemberProfile).mockResolvedValue({
      server_id: 's1',
      user_id: 'u1',
      has_profile: false,
      profile: {}
    } as never)
    await render(
      <ProfileCard
        profile={FULL}
        serverId="s1"
        noteScope={{ kind: 'server', serverId: 's1', hasOverride: true }}
      />
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Editar nota' }))
    expect(screen.getByText('Nota neste servidor')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Usar nota global' }))
    await waitFor(() => expect(patchMemberProfile).toHaveBeenCalledWith('s1', { status_text: null }))
  })

  // Salvar grava antes o texto, e isso já troca o escopo do cartão (a nota do servidor passa a existir).
  it('música na nota que herdava a global: a folha fica até o envio acabar e mostra o erro', async () => {
    jest.mocked(readSoundDuration).mockResolvedValue(200_000)
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.mp3', name: 'a.mp3', mimeType: 'audio/mpeg', size: 1000 }] } as never)
    let refuse: (err: unknown) => void = () => {}
    jest.mocked(uploadServerNoteMusic).mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)))
    jest.mocked(patchMemberProfile).mockResolvedValue({ server_id: 's1', user_id: 'u1', has_profile: true, profile: { status_text: 'codando' } } as never)
    const card = (hasOverride: boolean) => <ProfileCard profile={FULL} serverId="s1" noteScope={{ kind: 'server', serverId: 's1', hasOverride }} />

    const view = await render(card(false))
    await fireEvent.press(screen.getByRole('button', { name: 'Editar nota' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar música' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    await screen.findByDisplayValue('Evidências')
    await fireEvent.press(within(screen.getByTestId('folha')).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(uploadServerNoteMusic).toHaveBeenCalled())
    await view.rerender(card(true))
    expect(screen.getByText('Enviando…')).toBeOnTheScreen()
    await act(async () => refuse({ status: 507 }))
    expect(screen.getByText(/sem espaço/)).toBeOnTheScreen()
  })

  it('sem noteScope (ex.: editores de perfil) não abre editor inline da nota', async () => {
    await render(<ProfileCard profile={{ ...FULL, status_text: 'oi' }} />)
    expect(screen.queryByRole('button', { name: 'Editar nota' })).toBeNull()
  })

  it('na prévia da edição não abre editor inline da nota', async () => {
    await render(<ProfileCard profile={{ ...FULL, status_text: 'oi' }} noteScope={{ kind: 'global' }} preview />)
    expect(screen.queryByRole('button', { name: 'Editar nota' })).toBeNull()
  })
})

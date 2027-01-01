import { StyleSheet } from 'react-native'
import { useServerMembersStore } from '../store/serverMembersStore'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { NO_VOICE } from '../../call/lib/callTypes'
import { useRecentArrivalsStore } from '../../call/store/recentArrivalsStore'
import { useSpeakingStore } from '../../call/store/speakingStore'
import { VoiceMemberRow } from './VoiceMemberRow'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../castigo/components/CastigoActions', () => ({ CastigoActions: () => null }))
jest.mock('../../call/components/CallVoiceModeration', () => ({ CallVoiceModeration: () => null }))

const ana = { id: 'u1', username: 'ana', display_name: 'Ana', voice: NO_VOICE }

beforeEach(() => {
  jest.clearAllMocks()
  useSpeakingStore.getState().reset()
  useRecentArrivalsStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

describe('VoiceMemberRow', () => {
  it('quem está no canal de voz mostra a moldura (#482) no avatar', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={{ ...ana, avatar_decoration_url: '/api/profile-media/d' }} />)
    expect(screen.getByLabelText('Ana')).toBeOnTheScreen()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText('Visitante')).toBeNull()
  })

  it('visitante deste servidor leva o selo, também no que o leitor de tela diz', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={{ ...ana, guest: true, voice: { ...NO_VOICE, muted: true } }} />)
    expect(screen.getByLabelText(/^Ana, Visitante, /)).toBeOnTheScreen()
    expect(screen.getByText('Visitante')).toBeOnTheScreen()
  })

  it('quem transmite ganha o selo de ao vivo, junto do mudo', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={{ ...ana, live: true, voice: { ...NO_VOICE, muted: true } }} />)
    expect(screen.getByLabelText('Ana, silenciado, ao vivo')).toBeOnTheScreen()
    expect(screen.getByText('LIVE')).toBeOnTheScreen()
  })

  it('quem acabou de entrar ganha o selo "Chegou"', async () => {
    useRecentArrivalsStore.getState().join('v1', 'u1', 'me')
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={ana} />)
    expect(screen.getByLabelText('Ana, chegou')).toBeOnTheScreen()
    expect(screen.getByText('Chegou')).toBeOnTheScreen()
  })

  it('mostra quem está falando', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={ana} />)
    await act(async () => useSpeakingStore.getState().set(['u1']))
    expect(screen.getByRole('button', { name: 'Ana, falando' })).toBeOnTheScreen()
  })

  it('tocar abre o volume dela, com o caminho para o perfil', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={ana} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ana' }))
    expect(screen.getByRole('adjustable', { name: 'Volume de Ana' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ver perfil' }))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/perfil/[id]', params: { id: 'u1', servidor: 's1' } })
    expect(screen.queryByRole('adjustable')).toBeNull()
  })

  it('tocar em mim abre o meu perfil', async () => {
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={{ ...ana, id: 'me' }} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ana' }))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/perfil/[id]', params: { id: 'me', servidor: 's1' } })
  })
})

describe('VoiceMemberRow: estilo do nome neste servidor (#1040)', () => {
  it('o que a pessoa escolheu para o servidor ganha do estilo de sempre', async () => {
    const styled = (color: string) => ({ font: 'default', effect: 'solid', colors: [color] })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', member_profile: { name_style: styled('#00ff00') } }] } } as never)
    await render(<VoiceMemberRow channelId="v1" serverId="s1" member={{ ...ana, name_style: styled('#ff0000') }} />)
    expect(StyleSheet.flatten(screen.getByText('Ana').props.style).color).toBe('#00ff00')
  })
})

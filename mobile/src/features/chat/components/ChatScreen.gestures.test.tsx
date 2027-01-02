import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Vibration } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SheetProvider } from '../../../shared/ui/sheet/sheetHost'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../api/messages'
import { replyDrafts } from '../store/drafts'
import { ChatScreen, type ChatScreenProps } from './ChatScreen'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))
jest.mock('../../messageFavorites/api/messageFavorites', () => ({ listMessageFavoriteIds: jest.fn().mockResolvedValue([]) }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn().mockResolvedValue([]) }))
jest.mock('../../servers/api/members', () => ({
  getServerDetail: jest.fn().mockResolvedValue({ server: { id: 's1', name: 'Sala', owner_id: 'u1' }, roles: [], members: [{ user_id: 'u1', username: 'bia', display_name: 'Bia' }] })
}))
jest.mock('../../friends/api/presence', () => ({ fetchPresence: jest.fn().mockResolvedValue({}) }))

const theirs: Message = { id: 'm2', author_id: 'ana', author: { id: 'ana', username: 'ana', display_name: 'Ana' }, content: 'vamos jogar?', created_at: '2026-12-01T10:01:00Z' }
const mockMessages = [theirs]
jest.mock('../hooks/useRoomMessages', () => ({
  useRoomMessages: () => ({ messages: mockMessages, status: 'ready', hasMore: false, loadMore: jest.fn(), send: jest.fn(), retry: jest.fn(), patchMessage: jest.fn(), dropMessage: jest.fn() })
}))

const open = (props: Partial<ChatScreenProps> = {}) =>
  render(
    <GestureHandlerRootView>
      <SheetProvider>
        <ChatScreen variant="dm" id="d1" title="Ana" onBack={jest.fn()} {...props} />
      </SheetProvider>
    </GestureHandlerRootView>
  )

const drag = (testID: string, translationX: number) =>
  act(async () =>
    fireGestureHandler(getByGestureTestId(testID), [
      { state: State.BEGAN, translationX: 0, velocityX: 0 },
      { state: State.ACTIVE, translationX, velocityX: 0 },
      { state: State.END, translationX, velocityX: 0 }
    ])
  )

beforeEach(() => {
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu' } as never })
  replyDrafts.update('conversation:d1', null)
})
afterEach(() => jest.restoreAllMocks())

describe('ChatScreen: gestos', () => {
  it('arrastar a mensagem para a esquerda responde', async () => {
    const onBack = jest.fn()
    await open({ onBack })
    await drag('responder-m2', -90)
    expect(screen.getByLabelText('Cancelar resposta')).toBeOnTheScreen()
    expect(screen.getByText('@Ana')).toBeOnTheScreen()
    expect(onBack).not.toHaveBeenCalled()
  })

  it('sem poder escrever (tópico só de leitura), arrastar não responde', async () => {
    await open({ topic: { options: () => null, readOnly: true } })
    await drag('responder-m2', -90)
    expect(replyDrafts.get('conversation:d1')).toBeFalsy()
  })

  it('arrastar para a direita volta para a lista', async () => {
    const onBack = jest.fn()
    await open({ onBack })
    await drag('chat-voltar', 90)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('canal: tocar no nome abre os membros', async () => {
    await open({ variant: 'channel', id: 'c1', serverId: 's1', title: 'geral' })
    await fireEvent.press(screen.getByRole('button', { name: 'geral' }))
    expect(await screen.findByRole('header', { name: /Membros/ })).toBeOnTheScreen()
  })

  it('canal: arrastar o topo para a esquerda abre os membros', async () => {
    await open({ variant: 'channel', id: 'c1', serverId: 's1', title: 'geral' })
    await drag('topo-lateral', -90)
    expect(await screen.findByRole('header', { name: /Membros/ })).toBeOnTheScreen()
  })

  it('DM: arrastar o topo para a esquerda abre o perfil da pessoa', async () => {
    const onOpenProfile = jest.fn()
    await open({ peerId: 'ana', onOpenProfile })
    await drag('topo-lateral', -90)
    expect(onOpenProfile).toHaveBeenCalledWith('ana')
  })

  it('grupo: arrastar o topo ou tocar no nome abre os detalhes, com os membros', async () => {
    const onOpenDetails = jest.fn()
    await open({ variant: 'group', id: 'g1', title: 'Turma', onOpenDetails })
    await drag('topo-lateral', -90)
    await fireEvent.press(screen.getByRole('button', { name: 'Turma' }))
    expect(onOpenDetails).toHaveBeenCalledTimes(2)
  })
})

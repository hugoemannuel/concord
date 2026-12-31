import { useAuthStore } from '../../auth/store/authStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useProfileCardStore } from '../store/profileCardStore'
import { applyUserUpdate } from './userUpdate'

jest.mock('expo-secure-store')

const novo = { id: 'u2', username: 'bia', display_name: 'Bia Nova', avatar_url: '/n.png' }
const antiga = { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '/v.png', nameplate_url: '/faixa.png' }

describe('applyUserUpdate', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.com', status: 'invisible' } })
    useFriendsStore.setState({ friends: [antiga] })
    useConversationsStore.setState({ friends: [antiga], conversations: [{ id: 'c1', type: 'dm', name: '', other_user: antiga, members: [antiga], unread_count: 0, created_at: '', updated_at: '' }] })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u2', display_name: 'Bia', nickname: 'Bibi', role_ids: ['r'] }] } })
    useProfileCardStore.setState({ cards: { u2: { ...antiga, relationship: 'friend' } } })
  })

  it('troca nome e foto em amigos, conversas, membros e cartão, sem perder apelido, cargos nem vínculo', () => {
    applyUserUpdate(novo)
    expect(useFriendsStore.getState().friends[0]).toMatchObject({ display_name: 'Bia Nova', avatar_url: '/n.png', nameplate_url: null })
    const [c] = useConversationsStore.getState().conversations
    expect(c.other_user?.display_name).toBe('Bia Nova')
    expect(c.members[0].avatar_url).toBe('/n.png')
    expect(useServerMembersStore.getState().byServer.s1[0]).toMatchObject({ display_name: 'Bia Nova', nickname: 'Bibi', role_ids: ['r'] })
    expect(useProfileCardStore.getState().cards.u2).toMatchObject({ display_name: 'Bia Nova', relationship: 'friend' })
  })

  it('sem música no evento, a da nota sai da conta e do cartão', () => {
    const note_music = { url: '/api/note-music/a', title: 'Uma', duration_ms: 9_000 }
    useProfileCardStore.setState({ cards: { u2: { ...antiga, note_music } } })
    applyUserUpdate(novo)
    expect(useProfileCardStore.getState().cards.u2.note_music).toBeNull()
    applyUserUpdate({ id: 'eu', username: 'eu', display_name: 'Eu', note_music })
    expect(useAuthStore.getState().user?.note_music).toEqual(note_music)
  })

  it('a própria conta muda, mas o e-mail e o status escolhido ficam', () => {
    applyUserUpdate({ id: 'eu', username: 'eu', display_name: 'Eu Novo', status: 'offline' } as never)
    expect(useAuthStore.getState().user).toMatchObject({ display_name: 'Eu Novo', email: 'e@x.com', status: 'invisible' })
  })

  it('quem não aparece em lugar nenhum não refaz as listas', () => {
    const before = useFriendsStore.getState().friends
    const conversations = useConversationsStore.getState().conversations
    const byServer = useServerMembersStore.getState().byServer
    applyUserUpdate({ ...novo, id: 'x' })
    expect(useFriendsStore.getState().friends).toBe(before)
    expect(useConversationsStore.getState().conversations).toBe(conversations)
    expect(useServerMembersStore.getState().byServer).toBe(byServer)
  })
})

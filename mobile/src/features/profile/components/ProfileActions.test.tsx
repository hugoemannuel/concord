import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { getOrCreateConversationWith } from '../../chat/api/conversations'
import { acceptFriendRequest, sendFriendRequest } from '../../friends/api/friends'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { ProfileData } from '../lib/profileTypes'
import { ProfileActions } from './ProfileActions'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

jest.mock('expo-secure-store')
jest.mock('../../chat/api/conversations', () => ({ getOrCreateConversationWith: jest.fn().mockResolvedValue({ id: 'dm1' }) }))
jest.mock('../../servers/api/servers')
jest.mock('../../servers/api/roles')
jest.mock('../../friends/api/friends', () => ({
  listFriends: jest.fn().mockResolvedValue([]),
  listPending: jest.fn().mockResolvedValue([]),
  listBlocked: jest.fn().mockResolvedValue([]),
  sendFriendRequest: jest.fn().mockResolvedValue({ message: 'ok', result: 'sent' }),
  acceptFriendRequest: jest.fn().mockResolvedValue({ message: 'ok' })
}))

const me = { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.co', status: 'dnd' as const }
const bia = { id: 'u2', username: 'bia', display_name: 'Bia', relationship: 'shared_server' } as ProfileData
const props = { onOpenConversation: jest.fn(), onCalling: jest.fn() }

describe('ProfileActions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn', user: me })
    useFriendsStore.setState({ friends: [], pending: [], blocked: [], status: 'ready' })
  })

  it('no meu perfil: o meu status, que abre a escolha', async () => {
    await render(<ProfileActions profile={{ ...bia, id: 'me' }} {...props} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Status: Não perturbe' }))
    expect(screen.getByRole('radio', { name: 'Invisível' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Copiar perfil' })).toBeNull()
  })

  it('no meu perfil: "Editar perfil" abre o perfil que está na tela (o global ou o do servidor)', async () => {
    const onEditProfile = jest.fn()
    const { rerender } = await render(<ProfileActions profile={{ ...bia, id: 'me' }} {...props} onEditProfile={onEditProfile} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }))
    expect(onEditProfile).toHaveBeenLastCalledWith(undefined)
    await rerender(<ProfileActions profile={{ ...bia, id: 'me' }} {...props} ownProfileServerId="s1" onEditProfile={onEditProfile} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }))
    expect(onEditProfile).toHaveBeenLastCalledWith('s1')
    expect(screen.queryByRole('button', { name: 'Alterar apelido' })).toBeNull()
  })

  it('aberto de um servidor em que posso trocar o meu apelido: "Alterar apelido"', async () => {
    useServersStore.setState({ servers: [{ id: 's1', name: 'BH', owner_id: 'me' }] as never })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'me', username: 'ana', display_name: 'Ana', nickname: 'Aninha', role_ids: [] }] as never } })
    await render(<ProfileActions profile={{ ...bia, id: 'me' }} {...props} shownServerId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar apelido' }))
    expect(screen.getByLabelText('Apelido').props.value).toBe('Aninha')
  })

  it('de outra pessoa: mensagem, amizade e mais', async () => {
    await render(<ProfileActions profile={bia} {...props} />)
    expect(screen.getByRole('button', { name: 'Adicionar amigo' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Mais' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Copiar perfil' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar mensagem' }))
    await waitFor(() => expect(props.onOpenConversation).toHaveBeenCalledWith({ id: 'dm1', title: 'Bia' }))
    expect(getOrCreateConversationWith).toHaveBeenCalledWith('u2')
  })

  it('já amigos: sem o botão de amizade; o "Mais" tem ligar e remover amigo', async () => {
    useFriendsStore.setState({ friends: [{ id: 'u2', username: 'bia', display_name: 'Bia' }] })
    await render(<ProfileActions profile={bia} {...props} />)
    expect(screen.queryByRole('button', { name: 'Adicionar amigo' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Mais' }))
    expect(screen.getByRole('menuitem', { name: 'Ligar' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Remover amigo' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Bloquear' })).toBeOnTheScreen()
  })

  it('pessoa sem vínculo (aberta pelo ranking): sem atalhos de conversa, mas com Denunciar perfil (exceto os nossos bots)', async () => {
    await render(<ProfileActions profile={{ ...bia, relationship: 'none' }} {...props} />)
    expect(screen.queryByRole('button', { name: 'Enviar mensagem' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Copiar perfil' })).toBeOnTheScreen()
    const reportBtn = screen.getByRole('button', { name: 'Denunciar perfil' })
    expect(reportBtn).toBeOnTheScreen()
    await fireEvent.press(reportBtn)
    expect(await screen.findByText('Esta denúncia será enviada para a administração da Salinha.')).toBeOnTheScreen()

    await render(<ProfileActions profile={{ ...bia, id: '53414c49-4e48-4100-8000-000000000002', relationship: 'none', is_bot: true }} {...props} />)
    expect(screen.queryByRole('button', { name: 'Denunciar perfil' })).toBeNull()
  })

  it('só o servidor oficial em comum: pede amizade, mas não manda mensagem nem liga', async () => {
    await render(<ProfileActions profile={{ ...bia, relationship: 'official_server' }} {...props} />)
    expect(screen.queryByRole('button', { name: 'Enviar mensagem' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar amigo' }))
    await waitFor(() => expect(sendFriendRequest).toHaveBeenCalledWith('bia'))
    await fireEvent.press(screen.getByRole('button', { name: 'Mais' }))
    expect(screen.queryByRole('menuitem', { name: 'Ligar' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Bloquear' })).toBeOnTheScreen()
  })

  it('dono do servidor oficial: qualquer pessoa manda mensagem, mas não liga', async () => {
    await render(<ProfileActions profile={{ ...bia, relationship: 'official_owner' }} {...props} />)
    expect(screen.getByRole('button', { name: 'Enviar mensagem' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Mais' }))
    expect(screen.queryByRole('menuitem', { name: 'Ligar' })).toBeNull()
  })

  it('bot da comunidade: mensagem e mais, sem amizade', async () => {
    await render(<ProfileActions profile={{ ...bia, is_bot: true }} {...props} />)
    expect(screen.getByRole('button', { name: 'Enviar mensagem' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Adicionar amigo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copiar perfil' })).toBeNull()
  })

  it('adicionar amigo manda o pedido e avisa', async () => {
    await render(<ProfileActions profile={bia} {...props} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar amigo' }))
    await waitFor(() => expect(sendFriendRequest).toHaveBeenCalledWith('bia'))
    await waitFor(() => expect(JSON.stringify(useToastStore.getState())).toContain('Pedido enviado para Bia.'))
  })

  it('pedido que chegou: o botão aceita', async () => {
    useFriendsStore.setState({ pending: [{ user_id: 'u2', username: 'bia', display_name: 'Bia', direction: 'incoming', created_at: '' }] })
    await render(<ProfileActions profile={bia} {...props} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Aceitar pedido' }))
    await waitFor(() => expect(acceptFriendRequest).toHaveBeenCalledWith('bia'))
  })

  it('pedido que chegou de quem não tem vínculo: aceita e mostra Mais, sem enviar mensagem nem ligar', async () => {
    useFriendsStore.setState({ pending: [{ user_id: 'u2', username: 'bia', display_name: 'Bia', direction: 'incoming', created_at: '' }] })
    await render(<ProfileActions profile={{ ...bia, relationship: 'none', username: '' }} {...props} />)
    expect(screen.queryByRole('button', { name: 'Enviar mensagem' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Mais' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aceitar pedido' }))
    await waitFor(() => expect(acceptFriendRequest).toHaveBeenCalledWith('bia'))
  })
})

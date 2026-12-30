import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { Message } from '../api/messages'
import type { GroupedMessage } from '../lib/messageGroups'
import { timeText } from '../lib/dayLabel'
import { MessageItem } from './MessageItem'
import { MessageTextContext } from './markdown/messageTextContext'
import { MessageRowContext, type MessageRowActions } from './messageRowContext'

jest.mock('../../call/api/callInvites', () => ({ fetchInviteValid: jest.fn().mockResolvedValue(true), openCallInvite: jest.fn() }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const message = (over: Partial<Message> = {}): Message => ({
  id: 'm1',
  author_id: 'u1',
  author: { id: 'u1', username: 'ana', display_name: 'Ana Mobile' },
  content: 'olá, pessoal',
  created_at: '2026-10-28T09:05:00Z',
  ...over
})
const item = (over: Partial<GroupedMessage> = {}, msg: Message = message()): GroupedMessage => ({
  message: msg,
  showHeader: true,
  dayLabel: null,
  ...over
})

describe('MessageItem', () => {
  it('primeira do bloco: nome, hora (mensagem de hoje só mostra a hora) e texto', async () => {
    const created_at = new Date().toISOString()
    await render(<MessageItem item={item({}, message({ created_at }))} timeZone="UTC" />)
    expect(screen.getByText('Ana Mobile')).toBeOnTheScreen()
    expect(screen.getByText(timeText(created_at, 'UTC'))).toBeOnTheScreen()
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
  })

  it('o apelido que dei ao amigo aparece na DM, nunca no canal', async () => {
    useFriendNicknameStore.setState({ nicknames: { u1: 'Prima' } })
    const view = await render(<MessageItem item={item({}, message({ conversation_id: 'd1' }))} />)
    expect(screen.getByText('Prima')).toBeOnTheScreen()
    await view.rerender(<MessageItem item={item({}, message({ channel_id: 'c1' }))} />)
    expect(screen.getByText('Ana Mobile')).toBeOnTheScreen()
    expect(screen.queryByText('Prima')).toBeNull()
    useFriendNicknameStore.getState().reset()
  })

  it('mensagem antiga: data numérica e hora ao lado do nome', async () => {
    await render(<MessageItem item={item()} timeZone="UTC" />)
    expect(screen.getByText('28/10/2026 09:05')).toBeOnTheScreen()
  })

  it('encaminhada: o selo com a origem acima do texto da original', async () => {
    const forwarded_from = { message_id: 'm0', author_id: 'u2', author_name: 'Caio', channel_id: 'c1', channel_name: 'geral', created_at: '' }
    await render(<MessageItem item={item({}, message({ forwarded_from }))} timeZone="UTC" />)
    expect(screen.getByText('Encaminhada')).toBeOnTheScreen()
    expect(screen.getByText('de Caio · #geral')).toBeOnTheScreen()
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
  })

  it('em canal: o nome na cor do cargo e o ícone dele ao lado', async () => {
    const iconRole = { id: 'r', name: 'Artistas', position: 1, is_default: false, icon_emoji: '\u{1F3A8}' }
    const info = { labels: {}, roleColors: {}, mentionsMe: () => false, looks: new Map([['u1', { colorRole: { ...iconRole, color: 0x3498db }, iconRole }]]) }
    await render(
      <MessageTextContext.Provider value={info}>
        <MessageItem item={item()} timeZone="UTC" />
      </MessageTextContext.Provider>
    )
    expect(screen.getByText('Ana Mobile')).toHaveStyle({ color: '#3498db' })
    expect(screen.getByLabelText('Cargo: Artistas')).toBeOnTheScreen()
  })

  it('continuação do bloco: só o texto', async () => {
    await render(<MessageItem item={item({ showHeader: false })} timeZone="UTC" />)
    expect(screen.queryByText('Ana Mobile')).toBeNull()
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
  })

  it('abre um dia novo: mostra o separador por extenso', async () => {
    await render(<MessageItem item={item({ dayLabel: '2026-10-28' })} timeZone="UTC" />)
    expect(screen.getByText('28 de outubro de 2026')).toBeOnTheScreen()
  })

  it('mensagem editada leva o marcador do desktop', async () => {
    await render(<MessageItem item={item({}, message({ edited_at: '2026-10-28T09:10:00Z' }))} timeZone="UTC" />)
    expect(screen.getByText('(editada)')).toBeOnTheScreen()
  })

  it('convite para a call: o cartão no lugar do texto', async () => {
    await render(<MessageItem item={item({}, message({ call_invite: { call_id: 'c1', channel_id: 'v1', channel_name: 'Geral' } }))} timeZone="UTC" />)
    expect(screen.getByText('Geral')).toBeOnTheScreen()
    expect(screen.queryByText('olá, pessoal')).toBeNull()
  })

  it('GIF sem texto: mostra o GIF e nenhum texto', async () => {
    await render(<MessageItem item={item({}, message({ content: '', gif_url: 'https://g/x.gif', gif_metadata: { width: 200, height: 100 } }))} timeZone="UTC" />)
    expect(screen.getByLabelText('GIF')).toBeOnTheScreen()
    expect(screen.queryByText('olá, pessoal')).toBeNull()
  })

  it('figurinha e anexos aparecem junto do texto', async () => {
    const msg = message({
      sticker: { id: 's1', server_id: 'sv', name: 'oi', content_type: 'image/png' },
      attachments: [{ id: 'a1', kind: 'audio', content_type: 'audio/mpeg', filename: 'voz.mp3', size_bytes: 2048 }]
    })
    await render(<MessageItem item={item({}, msg)} timeZone="UTC" />)
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
    expect(screen.getByText('voz.mp3')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeOnTheScreen()
  })

  it('aviso das temporárias (system_kind disappearing): linha centralizada, sem autor', async () => {
    await render(<MessageItem item={item({}, message({ system_kind: 'disappearing', content: 'Ana ativou as mensagens temporárias: 7 dias' }))} timeZone="UTC" />)
    expect(screen.getByText('Ana ativou as mensagens temporárias: 7 dias')).toBeOnTheScreen()
    expect(screen.queryByText('Ana Mobile')).toBeNull()
  })

  it('mensagem do Maestro (system_kind music): cartão do bot com o selo BOT', async () => {
    await render(<MessageItem item={item({}, message({ system_kind: 'music', content: '🎵 tocando **Boa noite**' }))} timeZone="UTC" />)
    expect(screen.getByText('BOT')).toBeOnTheScreen()
    expect(screen.getByText('Boa noite')).toBeOnTheScreen()
  })

  it('autor ausente: não quebra', async () => {
    await render(<MessageItem item={item({}, message({ author: undefined }))} timeZone="UTC" />)
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
  })

  it('tocar no nome ou na foto do autor abre o perfil dele', async () => {
    const onOpenProfile = jest.fn()
    await render(<MessageItem item={item()} timeZone="UTC" onOpenProfile={onOpenProfile} />)
    await fireEvent.press(screen.getByText('Ana Mobile'))
    await fireEvent.press(screen.getByText('A'))
    expect(onOpenProfile).toHaveBeenNthCalledWith(1, 'u1')
    expect(onOpenProfile).toHaveBeenNthCalledWith(2, 'u1')
  })

  it('sem onOpenProfile o nome não é um botão', async () => {
    await render(<MessageItem item={item()} timeZone="UTC" />)
    expect(screen.queryByRole('button', { name: 'Ana Mobile' })).toBeNull()
  })

  it('autor ausente: ainda abre o perfil pelo id da mensagem', async () => {
    const onOpenProfile = jest.fn()
    await render(
      <MessageItem item={item({}, message({ author: undefined, author_id: 'u7' }))} timeZone="UTC" onOpenProfile={onOpenProfile} />
    )
    await fireEvent.press(screen.getByText('Usuário'))
    expect(onOpenProfile).toHaveBeenCalledWith('u7')
  })

  it('figurinha apagada na origem mostra o :nome:', async () => {
    await render(<MessageItem item={item({}, message({ content: '', deleted_sticker_name: 'gato' }))} timeZone="UTC" />)
    expect(screen.getByText(':gato:')).toBeOnTheScreen()
  })

  describe('com as ações do chat', () => {
    const actions = (over: Partial<MessageRowActions> = {}): MessageRowActions => ({
      meId: 'eu',
      canReact: true,
      highlightedId: null,
      openMenu: jest.fn(),
      swipeReply: null,
      toggleReaction: jest.fn(),
      addReaction: jest.fn(),
      removeEmbeds: jest.fn(),
      votePoll: jest.fn(),
      endPoll: jest.fn(),
      canModerate: false,
      jumpTo: jest.fn(),
      findMessage: () => undefined,
      ...over
    })

    it('segurar o dedo abre o menu da mensagem', async () => {
      const row = actions()
      await render(
        <MessageRowContext.Provider value={row}>
          <MessageItem item={item()} timeZone="UTC" />
        </MessageRowContext.Provider>
      )
      await fireEvent(screen.getByText('olá, pessoal'), 'longPress')
      expect(row.openMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }))
    })

    it('reações e citação da resposta aparecem', async () => {
      const row = actions()
      const reply_to = { id: 'm0', author_id: 'u2', author: { id: 'u2', username: 'caio', display_name: 'Caio' }, content: 'bora?' }
      const reactions = [{ emoji: '🔥', count: 1, user_ids: ['eu'] }]
      await render(
        <MessageRowContext.Provider value={row}>
          <MessageItem item={item({}, message({ reply_to_id: 'm0', reply_to, reactions }))} timeZone="UTC" />
        </MessageRowContext.Provider>
      )
      expect(screen.getByText('@Caio')).toBeOnTheScreen()
      await fireEvent.press(screen.getByLabelText('🔥: 1 reação'))
      expect(row.toggleReaction).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), '🔥')
    })
  })
})

describe('MessageItem: moldura (#482)', () => {
  it('a moldura do autor aparece no avatar, parada no chat como no desktop fora do hover', async () => {
    const author = { id: 'u1', username: 'ana', display_name: 'Ana Mobile', avatar_decoration_url: '/api/profile-media/a_d' }
    await render(<MessageItem item={item({}, message({ author }))} timeZone="UTC" />)
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true }).props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_d/static' })
  })

  it('mensagem que abriu um tópico mostra o cartão dele', async () => {
    const topic = { id: 't1', name: 'Raid', message_count: 2, last_activity_at: new Date().toISOString(), archived: false, locked: false }
    await render(<MessageItem item={item({}, message({ topic }))} timeZone="UTC" />)
    expect(screen.getByRole('button', { name: 'Tópico Raid, 2 mensagens · agora' })).toBeOnTheScreen()
  })

  const serverInfo = { labels: {}, roleColors: {}, mentionsMe: () => false, nicknames: { u1: 'Aninha' }, serverId: 's1', serverName: 'Clube' }
  const inServer = (msg: Message, over: Partial<GroupedMessage> = {}, onOpenProfile?: (id: string) => void) => (
    <MessageTextContext.Provider value={serverInfo}>
      <MessageItem item={item(over, msg)} timeZone="UTC" onOpenProfile={onOpenProfile} />
    </MessageTextContext.Provider>
  )

  it('em canal, o autor aparece com o apelido do servidor; o webhook, com o nome dele', async () => {
    const view = await render(inServer(message({ channel_id: 'c1' })))
    expect(screen.getByText('Aninha')).toBeOnTheScreen()
    expect(screen.queryByText('Ana Mobile')).toBeNull()
    await view.rerender(inServer(message({ channel_id: 'c1', webhook_id: 'w1' })))
    expect(screen.getByText('Ana Mobile')).toBeOnTheScreen()
  })

  it('primeira do dia mandada pelo Maestro: o separador continua', async () => {
    await render(<MessageItem item={item({ dayLabel: '2026-10-28' }, message({ system_kind: 'maestro', content: 'Tocando agora' }))} timeZone="UTC" />)
    expect(screen.getByText('28 de outubro de 2026')).toBeOnTheScreen()
  })

  it('mensagem do próprio servidor sai com o nome dele, não de quem responde por ele', async () => {
    await render(inServer(message({ system_kind: 'birthday', content: 'O servidor Clube deseja feliz aniversário!' })))
    expect(screen.getByText('Clube')).toBeOnTheScreen()
    expect(screen.getByText('Servidor')).toBeOnTheScreen()
    expect(screen.getByText('O servidor Clube')).toBeOnTheScreen()
    expect(screen.queryByText('Aninha')).toBeNull()
  })

  it('de quem bloqueei: escondida até tocar em Mostrar, e aí com o nome', async () => {
    useFriendsStore.setState({ blocked: [{ id: 'u1', username: 'ana', display_name: 'Ana Mobile' }] })
    await render(<MessageItem item={item({ showHeader: false })} timeZone="UTC" />)
    expect(screen.queryByText('olá, pessoal')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar mensagem bloqueada' }))
    expect(screen.getByText('olá, pessoal')).toBeOnTheScreen()
    expect(screen.getByText('Ana Mobile')).toBeOnTheScreen()
    await act(async () => useFriendsStore.setState({ blocked: [] }))
  })

  it('fixada leva o selo, também no meio de um bloco', async () => {
    const pinned = message({ pinned_at: '2026-10-28T10:00:00Z' })
    const view = await render(<MessageItem item={item({}, pinned)} timeZone="UTC" />)
    expect(screen.getByLabelText('Mensagem fixada')).toBeOnTheScreen()
    await view.rerender(<MessageItem item={item({ showHeader: false }, pinned)} timeZone="UTC" />)
    expect(screen.getByLabelText('Mensagem fixada')).toBeOnTheScreen()
  })

  it('figurinha apagada: avisa no lugar dela', async () => {
    await render(<MessageItem item={item({}, message({ content: '', sticker_id: 's1' }))} timeZone="UTC" />)
    expect(screen.getByText('Figurinha indisponível')).toBeOnTheScreen()
  })
})

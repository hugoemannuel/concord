import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useAuthStore } from '../../auth/store/authStore'
import { uploadAttachment } from '../../chat/api/upload'
import { pickFromGallery } from '../../chat/lib/pickFiles'
import { Perm } from '../../servers/lib/permissions'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { createPost, getForumSettings, type ForumSettings } from '../api/forum'
import { postFixture as post } from '../lib/postFixture'
import { usePostDraftStore } from '../store/postDraftStore'
import { PostFormScreen } from './PostFormScreen'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() }, onRealtimeReconnect: () => () => {} }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../chat/api/upload', () => ({ uploadAttachment: jest.fn() }))
jest.mock('../../chat/lib/pickFiles', () => ({ pickFromGallery: jest.fn(), pickFromCamera: jest.fn(), pickDocuments: jest.fn() }))
jest.mock('../api/forum', () => ({ getForumSettings: jest.fn(), createPost: jest.fn() }))

const settings: ForumSettings = { channel_id: 'f1', guidelines: '', default_sort: 'activity', require_tag: true, tags: [{ id: 'g1', name: 'Bug', emoji: '' }] }
const allow = (permissions: number) => useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions, is_default: true }] } } as never)

async function open() {
  const onCreated = jest.fn()
  await render(<PostFormScreen channelId="f1" forumName="ideias" serverId="s1" onCreated={onCreated} onBack={jest.fn()} />)
  await screen.findByRole('checkbox', { name: 'Etiqueta Bug' })
  return { onCreated }
}
const publish = () => fireEvent.press(screen.getByRole('button', { name: 'Publicar' }))
const fill = async () => {
  await fireEvent.changeText(screen.getByLabelText('Título'), ' Áudio falhando ')
  await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'começou hoje')
}

beforeEach(() => {
  jest.clearAllMocks()
  usePostDraftStore.getState().reset()
  useAuthStore.setState({ user: { id: 'bia', username: 'bia' } as never })
  useMyRolesStore.setState({ userId: 'bia', byServer: { s1: [] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', username: 'ana', display_name: 'Ana' }] } } as never)
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [{ id: 'f1', server_id: 's1', name: 'ideias', type: 'forum', overwrites: [] }] } } as never)
  allow(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ATTACH_FILES)
  jest.mocked(getForumSettings).mockResolvedValue(settings)
})

describe('PostFormScreen', () => {
  it('diz o que falta e, completo, publica e entrega o post', async () => {
    jest.mocked(createPost).mockResolvedValue(post())
    const { onCreated } = await open()
    await publish()
    expect(screen.getByText('Dê um título ao post.')).toBeOnTheScreen()
    await fill()
    await publish()
    expect(screen.getByText('Escolha pelo menos uma etiqueta.')).toBeOnTheScreen()
    expect(createPost).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Etiqueta Bug' }))
    await publish()
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' })))
    expect(createPost).toHaveBeenCalledWith('f1', { title: 'Áudio falhando', content: 'começou hoje', attachment_ids: [], tag_ids: ['g1'], mention_role_ids: [] })
  })

  it('o anexo sobe para o fórum e vai junto, mesmo sem texto', async () => {
    jest.mocked(getForumSettings).mockResolvedValue({ ...settings, require_tag: false })
    jest.mocked(pickFromGallery).mockResolvedValue([{ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 10 }])
    jest.mocked(uploadAttachment).mockResolvedValue({ id: 'att1' } as never)
    jest.mocked(createPost).mockResolvedValue(post())
    const { onCreated } = await open()
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Foto')
    await fireEvent.press(screen.getByRole('button', { name: 'Anexar arquivo' }))
    // O mesmo menu do chat, sem o que é só do campo de mensagem.
    expect(screen.queryByRole('button', { name: 'Enviar depois' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Fotos e vídeos' }))
    await waitFor(() => expect(uploadAttachment).toHaveBeenCalledWith('forum:f1', expect.objectContaining({ name: 'a.png' }), expect.anything()))
    await screen.findByText('a.png')
    await publish()
    await waitFor(() => expect(onCreated).toHaveBeenCalled())
    expect(jest.mocked(createPost).mock.calls[0][1].attachment_ids).toEqual(['att1'])
  })

  it('recusado pelo servidor: o motivo aparece e o rascunho fica', async () => {
    jest.mocked(createPost).mockRejectedValue(new ApiError(429, 'x', 'slowmode', { retry_after: 12 }))
    const { onCreated } = await open()
    await fill()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Etiqueta Bug' }))
    await publish()
    expect(await screen.findByText('Modo lento: aguarde 12 s para criar outro.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem').props.value).toBe('começou hoje')
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('o "@" sugere os membros; sem permissão de anexar não há o botão', async () => {
    allow(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES)
    await open()
    expect(screen.queryByRole('button', { name: 'Anexar arquivo' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'oi @an')
    await fireEvent(screen.getByLabelText('Mensagem'), 'selectionChange', { nativeEvent: { selection: { start: 6, end: 6 } } })
    await fireEvent.press(await screen.findByRole('button', { name: 'Mencionar Ana' }))
    expect(screen.getByLabelText('Mensagem').props.value).toBe('oi @ana ')
  })

  it('voltar sem publicar guarda o título e o texto; publicar limpa', async () => {
    jest.mocked(createPost).mockResolvedValue(post())
    await open()
    await fill()
    await screen.unmount()
    const { onCreated } = await open()
    expect(screen.getByLabelText('Título').props.value).toBe(' Áudio falhando ')
    expect(screen.getByLabelText('Mensagem').props.value).toBe('começou hoje')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Etiqueta Bug' }))
    await publish()
    await waitFor(() => expect(onCreated).toHaveBeenCalled())
    await screen.unmount()
    await open()
    expect(screen.getByLabelText('Mensagem').props.value).toBe('')
  })

  it('etiqueta apagada no meio: relê as do fórum para escolher de novo', async () => {
    jest.mocked(createPost).mockRejectedValue(new ApiError(400, 'x', 'invalid_tags'))
    await open()
    await fill()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Etiqueta Bug' }))
    jest.mocked(getForumSettings).mockResolvedValue({ ...settings, tags: [{ id: 'g9', name: 'Nova', emoji: '' }] })
    await publish()
    expect(await screen.findByText('Uma das etiquetas não existe mais. Escolha de novo.')).toBeOnTheScreen()
    expect(await screen.findByRole('checkbox', { name: 'Etiqueta Nova' })).toBeOnTheScreen()
  })
})

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createAudioPlayer } from 'expo-audio'
import { useNetworkStore } from '../../../shared/store/networkStore'
import type { SendOutcome } from '../hooks/useRoomMessages'
import { uploadAttachment } from '../api/upload'
import { hasCopiedImage, pasteImage } from '../lib/pasteImage'
import { pickDocuments, pickFromCamera, pickFromGallery } from '../lib/pickFiles'
import { useToastStore } from '../../../shared/store/toastStore'
import { createScheduled } from '../../agenda/api/agenda'
import { useRecentExpressions } from '../../emojis/store/recentExpressions'
import { RECORD_MIN_MS } from '../lib/voiceRecord'
import { OPEN_ACCESS } from '../lib/writeAccess'
import { textDrafts } from '../store/drafts'
import { slowmodeUntil } from '../store/slowmodeStore'
import { Composer } from './Composer'

jest.mock('../../agenda/api/agenda', () => ({ createScheduled: jest.fn(), listScheduled: jest.fn().mockResolvedValue([]), listReminders: jest.fn().mockResolvedValue([]) }))

jest.mock('../hooks/useGifSearch', () => ({
  useGifSearch: () => ({ gifs: [{ id: 'g1', title: 'gatinho', url: 'https://g/u.gif', preview_url: 'https://g/p.gif', width: 200, height: 100 }], loading: false })
}))
jest.mock('../api/stickers', () => ({
  fetchStickerPacks: () => Promise.resolve([]),
  fetchMyStickers: () =>
    Promise.resolve([{ server_id: 'srv', server_name: 'Salinha', stickers: [{ id: 's1', server_id: 'srv', uploader_id: 'u', name: 'oi', content_type: 'image/png', size_bytes: 1, created_at: '' }] }])
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/upload', () => ({ uploadAttachment: jest.fn() }))
jest.mock('../lib/deviceFile', () => ({ messageTextFile: (text: string) => ({ uri: 'file:///message.txt', name: 'message.txt', mimeType: 'text/plain', size: text.length }) }))
jest.mock('../lib/pasteImage', () => ({ hasCopiedImage: jest.fn().mockResolvedValue(false), pasteImage: jest.fn() }))
jest.mock('../lib/pickFiles', () => ({ pickDocuments: jest.fn(), pickFromGallery: jest.fn(), pickFromCamera: jest.fn() }))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Mensagem para #geral'), text)
const press = () => fireEvent.press(screen.getByRole('button', { name: 'Enviar' }))
const FORBIDDEN = 'Você não tem permissão para enviar mensagens neste canal.'
const setup = (onSend: (t: string) => Promise<SendOutcome>, forbiddenNotice: string | null = FORBIDDEN) =>
  render(<Composer label="Mensagem para #geral" room="channel:c1" onSend={onSend} forbiddenNotice={forbiddenNotice ?? undefined} />)

describe('Composer', () => {
  beforeEach(() => {
    useNetworkStore.setState({ online: true })
    useToastStore.setState({ current: null })
    textDrafts.store.getState().clear()
    slowmodeUntil.store.getState().clear()
    useRecentExpressions.setState({ emoji: {}, sticker: {} })
  })

  it('modo lento: avisa quanto falta e o texto fica no campo', async () => {
    await setup(jest.fn().mockResolvedValue({ slowmode: 12 }))
    await type('oi')
    await press()
    expect(await screen.findByText('Modo lento: aguarde 12 s para mandar outra mensagem.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('oi')
  })

  it('canal de servidor: digitar "/" sugere os comandos do Maestro e tocar completa', async () => {
    await render(<Composer label="Mensagem para #geral" room="channel:c1" serverId="sv" onSend={jest.fn()} />)
    await type('/pl')
    await fireEvent.press(screen.getByRole('button', { name: 'Maestro: /play <link ou nome>' }))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('/play ')
  })

  it('DM (sem servidor): não sugere comandos do Maestro', async () => {
    await setup(jest.fn())
    await type('/pl')
    expect(screen.queryByRole('button', { name: 'Maestro: /play <link ou nome>' })).toBeNull()
  })

  const attach = async (label: string) => {
    await fireEvent.press(screen.getByRole('button', { name: 'Anexar arquivo' }))
    await fireEvent.press(await screen.findByRole('button', { name: label }))
  }
  const picked = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 1000 }
  const uploaded = { id: 'att1', kind: 'image', content_type: 'image/png', filename: 'a.png', size_bytes: 1000 }

  it('anexo: escolhe nos arquivos, sobe e envia só com o anexo (sem texto); depois limpa o rascunho', async () => {
    jest.mocked(pickDocuments).mockResolvedValue([picked])
    jest.mocked(uploadAttachment).mockResolvedValue(uploaded as never)
    const onSend = jest.fn().mockResolvedValue('ok')
    await setup(onSend)
    await attach('Arquivos')
    expect(await screen.findByText('a.png')).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled())
    await press()
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('', { attachmentIds: ['att1'] }))
    await waitFor(() => expect(screen.queryByText('a.png')).toBeNull())
    expect(uploadAttachment).toHaveBeenCalledWith('channel:c1', picked, expect.any(Object))
  })

  it('visualização única: só com a sala permitindo; ligada, vai no envio e desliga depois', async () => {
    jest.mocked(pickDocuments).mockResolvedValue([picked])
    jest.mocked(uploadAttachment).mockResolvedValue(uploaded as never)
    const onSend = jest.fn().mockResolvedValue('ok')
    const view = await setup(onSend)
    await attach('Arquivos')
    await screen.findByText('a.png')
    expect(screen.queryByRole('switch', { name: 'Visualização única' })).toBeNull()
    await view.rerender(<Composer label="Mensagem para #geral" room="channel:c1" onSend={onSend} viewOnceAllowed />)
    await fireEvent.press(screen.getByRole('switch', { name: 'Visualização única' }))
    expect(screen.getByRole('switch', { name: 'Visualização única' })).toBeChecked()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled())
    await press()
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('', { attachmentIds: ['att1'], viewOnce: true }))
  })

  it('anexo subindo: o botão Enviar espera; remover tira o anexo', async () => {
    jest.mocked(pickFromGallery).mockResolvedValue([picked])
    jest.mocked(uploadAttachment).mockImplementation(() => new Promise(() => {}))
    await setup(jest.fn())
    await type('oi')
    await attach('Fotos e vídeos')
    expect(await screen.findByRole('progressbar')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar envio de a.png' }))
    expect(screen.queryByText('a.png')).toBeNull()
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled()
  })

  it('com uma imagem copiada, dá para colar como anexo', async () => {
    jest.mocked(hasCopiedImage).mockResolvedValueOnce(true)
    jest.mocked(pasteImage).mockResolvedValue([{ ...picked, name: 'imagem.png' }])
    jest.mocked(uploadAttachment).mockResolvedValue(uploaded as never)
    await setup(jest.fn())
    await attach('Colar imagem')
    expect(await screen.findByText('imagem.png')).toBeOnTheScreen()
  })

  it('":fog" sugere o emoji e o toque escreve no lugar, com o cursor depois', async () => {
    await setup(jest.fn())
    await type('que :fog')
    await fireEvent(screen.getByLabelText('Mensagem para #geral'), 'selectionChange', { nativeEvent: { selection: { start: 8, end: 8 } } })
    await fireEvent.press(screen.getByRole('button', { name: 'Fogo' }))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('que 🔥 ')
    expect(screen.queryByLabelText('Sugestões de emoji')).toBeNull()
  })

  it('anexo grande demais mostra o motivo; câmera cancelada não anexa nada', async () => {
    jest.mocked(pickDocuments).mockResolvedValue([{ ...picked, name: 'x.zip', size: 101 * 1024 * 1024 }])
    await setup(jest.fn())
    await attach('Arquivos')
    expect(await screen.findByText('"x.zip" tem mais de 100 MB.')).toBeOnTheScreen()
    jest.mocked(pickFromCamera).mockResolvedValue([])
    await attach('Câmera')
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('falha no seletor não derruba o campo', async () => {
    jest.mocked(pickDocuments).mockRejectedValue(new Error('indisponível'))
    await setup(jest.fn())
    await attach('Arquivos')
    expect(screen.getByLabelText('Mensagem para #geral')).toBeOnTheScreen()
  })

  const openPicker = () => fireEvent.press(screen.getByRole('button', { name: 'Emojis, GIFs e figurinhas' }))

  it('seletor: emoji entra no texto e fecha o seletor', async () => {
    await setup(jest.fn())
    await openPicker()
    await fireEvent.press(await screen.findByRole('button', { name: 'Joinha' }))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('👍')
    expect(screen.queryByRole('tablist')).toBeNull()
  })

  it('seletor: emoji entra onde está o cursor, não no fim', async () => {
    await setup(jest.fn())
    await type('oi gente')
    await fireEvent(screen.getByLabelText('Mensagem para #geral'), 'selectionChange', { nativeEvent: { selection: { start: 2, end: 2 } } })
    await openPicker()
    await fireEvent.press(await screen.findByRole('button', { name: 'Joinha' }))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('oi👍 gente')
  })

  it('seletor: escolher um GIF envia na hora com a URL, as medidas e o texto do campo, que sai junto', async () => {
    const onSend = jest.fn().mockResolvedValue('ok')
    await setup(onSend)
    await type('olha isso')
    await openPicker()
    await fireEvent.press(await screen.findByRole('tab', { name: /GIFs/ }))
    await fireEvent.press(screen.getByRole('button', { name: 'gatinho' }))
    await waitFor(() =>
      expect(onSend).toHaveBeenCalledWith('olha isso', { gifUrl: 'https://g/u.gif', gifMetadata: { width: 200, height: 100, preview_url: 'https://g/p.gif' } })
    )
    await waitFor(() => expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe(''))
  })

  it('seletor: figurinha do servidor envia o id', async () => {
    const onSend = jest.fn().mockResolvedValue('ok')
    await render(<Composer label="Mensagem para #geral" room="channel:c1" serverId="sv" onSend={onSend} />)
    await openPicker()
    await fireEvent.press(await screen.findByRole('tab', { name: /Figurinhas/ }))
    await fireEvent.press(await screen.findByRole('button', { name: 'oi' }))
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('', { stickerId: 's1' }))
  })

  it('seletor na DM: as figurinhas dos meus servidores também valem', async () => {
    const onSend = jest.fn().mockResolvedValue('ok')
    await setup(onSend)
    await openPicker()
    await fireEvent.press(await screen.findByRole('tab', { name: /Figurinhas/ }))
    expect(await screen.findByRole('button', { name: 'oi' })).toBeOnTheScreen()
  })

  it('seletor: falha ao enviar o GIF mostra o aviso e o texto continua no campo', async () => {
    await setup(jest.fn().mockResolvedValue('error'))
    await type('olha isso')
    await openPicker()
    await fireEvent.press(await screen.findByRole('tab', { name: /GIFs/ }))
    await fireEvent.press(screen.getByRole('button', { name: 'gatinho' }))
    expect(await screen.findByText('Não foi possível enviar o GIF.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('olha isso')
  })

  it('enviar chama onSend com o texto e limpa o campo', async () => {
    const onSend = jest.fn().mockResolvedValue('ok')
    await setup(onSend)
    await type('oi')
    await press()
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('oi', undefined))
    await waitFor(() => expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe(''))
  })

  it('áudio para ouvir antes: usa a linha toda, toca do aparelho e trocar de sala descarta', async () => {
    const onSend = jest.fn()
    const view = await setup(onSend)
    const mic = screen.getByRole('button', { name: 'Gravar áudio' })
    const at = (pageY: number) => ({ nativeEvent: { pageX: 300, pageY } })
    await act(async () => fireEvent(mic, 'responderGrant', at(700)))
    await act(() => new Promise((r) => setTimeout(r, RECORD_MIN_MS + 50)))
    await act(async () => fireEvent(mic, 'responderMove', at(500)))
    await act(async () => fireEvent(mic, 'responderRelease', at(500)))
    expect(screen.queryByRole('button', { name: 'Anexar arquivo' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Tocar' }))
    expect(createAudioPlayer).toHaveBeenCalledWith({ uri: 'file:///gravacao.m4a' })
    await view.rerender(<Composer label="Mensagem para #outro" room="channel:c2" onSend={onSend} />)
    expect(screen.queryByRole('button', { name: 'Enviar gravação' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Anexar arquivo' })).toBeOnTheScreen()
  })

  it('campo vazio: o microfone fica no lugar do Enviar; com texto, volta o Enviar', async () => {
    await setup(jest.fn())
    expect(screen.queryByRole('button', { name: 'Enviar' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Gravar áudio' })).toBeOnTheScreen()
    await type('   ')
    expect(screen.getByRole('button', { name: 'Gravar áudio' })).toBeOnTheScreen()
    await type('oi')
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Gravar áudio' })).toBeNull()
  })

  it('falha: o texto volta ao campo e aparece o aviso', async () => {
    await setup(jest.fn().mockResolvedValue('error'))
    await type('oi')
    await press()
    expect(await screen.findByText('Não foi possível enviar. Tente de novo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('oi')
  })

  it('403: aviso de permissão', async () => {
    await setup(jest.fn().mockResolvedValue('forbidden'))
    await type('oi')
    await press()
    expect(await screen.findByText('Você não tem permissão para enviar mensagens neste canal.')).toBeOnTheScreen()
  })

  it('403 sem texto próprio (DM): cai no aviso genérico de falha', async () => {
    await setup(jest.fn().mockResolvedValue('forbidden'), null)
    await type('oi')
    await press()
    expect(await screen.findByText('Não foi possível enviar. Tente de novo.')).toBeOnTheScreen()
  })

  it('sem rede: botão desativado mesmo com texto', async () => {
    useNetworkStore.setState({ online: false })
    await setup(jest.fn())
    await type('oi')
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  })

  it('o campo libera na hora: o que for digitado durante o envio não some quando a resposta chega', async () => {
    let finish: (o: SendOutcome) => void = () => {}
    const onSend = jest.fn().mockReturnValue(new Promise((r) => (finish = r)))
    await setup(onSend)
    await type('oi')
    await press()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('')
    await type('tudo bem?')
    await act(async () => finish('ok'))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('tudo bem?')
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('falhou e já havia texto novo: ele fica, e o aviso oferece restaurar o que falhou', async () => {
    let finish: (o: SendOutcome) => void = () => {}
    await setup(jest.fn().mockReturnValue(new Promise((r) => (finish = r))))
    await type('oi gente')
    await press()
    await type('e aí')
    await act(async () => finish('error'))
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('e aí')
    const { action } = useToastStore.getState().current!
    expect(action?.label).toBe('Restaurar')
    await act(async () => action?.run())
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('oi gente e aí')
  })

  it('saiu do chat antes da resposta: o texto que falhou espera no rascunho e o aviso aparece', async () => {
    let finish: (o: SendOutcome) => void = () => {}
    const view = await setup(jest.fn().mockReturnValue(new Promise((r) => (finish = r))))
    await type('oi')
    await press()
    await view.unmount()
    await act(async () => finish('forbidden'))
    expect(useToastStore.getState().current).toMatchObject({ text: FORBIDDEN, tone: 'error' })
    expect(textDrafts.get('channel:c1')).toBe('oi')
  })

  it('editando: o texto da mensagem entra no campo, o botão salva e o rascunho volta no fim', async () => {
    const onSubmitEdit = jest.fn().mockResolvedValue(null)
    const props = { label: 'Mensagem para #geral', room: 'channel:c1', onSend: jest.fn(), onCancelContext: jest.fn(), onSubmitEdit }
    const view = await render(<Composer {...props} />)
    await type('rascunho')
    await view.rerender(<Composer {...props} context={{ kind: 'edit', messageId: 'm1' }} editing={{ id: 'm1', content: 'texto antigo' }} />)
    expect(screen.getByText('Editando mensagem')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('texto antigo')
    expect(screen.queryByLabelText('Anexar arquivo')).toBeNull()
    await type('texto novo')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar edição' }))
    expect(onSubmitEdit).toHaveBeenCalledWith('texto novo')
    await view.rerender(<Composer {...props} />)
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('rascunho')
  })

  it('edição que falha avisa e o texto fica', async () => {
    const onSubmitEdit = jest.fn().mockResolvedValue('Essa mensagem não existe mais.')
    await render(
      <Composer label="Mensagem para #geral" room="channel:c1" onSend={jest.fn()} context={{ kind: 'edit', messageId: 'm1' }} onCancelContext={jest.fn()} editing={{ id: 'm1', content: 'oi' }} onSubmitEdit={onSubmitEdit} />
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar edição' }))
    expect(await screen.findByText('Essa mensagem não existe mais.')).toBeOnTheScreen()
  })

  it('respondendo: a barra mostra para quem e o X cancela', async () => {
    const onCancel = jest.fn()
    await render(
      <Composer
        label="Mensagem para #geral"
        room="channel:c1"
        onSend={jest.fn()}
        context={{ kind: 'reply', messageId: 'm1', authorName: 'Ana', preview: 'vamos jogar?' }}
        onCancelContext={onCancel}
      />
    )
    expect(screen.getByText('@Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Cancelar resposta'))
    expect(onCancel).toHaveBeenCalled()
  })

  it('"@" sugere quem está na sala; escolher escreve a menção e o cargo vai junto no envio', async () => {
    const onSend = jest.fn().mockResolvedValue('ok')
    const directory = {
      people: [{ username: 'ana', display_name: 'Ana', nickname: 'Aninha' }],
      labels: {},
      roles: [{ id: 'r1', name: 'Mods', color: null, position: 1, mentionable: true, is_default: false }],
      roleColors: {}
    }
    await render(<Composer label="Mensagem para #geral" room="channel:c1" onSend={onSend} mentions={{ directory, canMentionEveryone: false }} />)
    const input = screen.getByLabelText('Mensagem para #geral')
    await fireEvent.changeText(input, 'oi @an')
    await fireEvent(input, 'selectionChange', { nativeEvent: { selection: { start: 6, end: 6 } } })
    await fireEvent.press(screen.getByLabelText('Mencionar Aninha'))
    expect(input.props.value).toBe('oi @ana ')
    await fireEvent.changeText(input, 'oi @ana @mo')
    await fireEvent(input, 'selectionChange', { nativeEvent: { selection: { start: 11, end: 11 } } })
    await fireEvent.press(screen.getByLabelText('Mencionar @Mods'))
    await press()
    expect(onSend).toHaveBeenCalledWith('oi @ana @mods ', { mentionRoleIds: ['r1'] })
  })

  describe('o que dá para escrever', () => {
    const withAccess = (over: Partial<typeof OPEN_ACCESS>, more = {}) =>
      render(<Composer label="Mensagem para #geral" room="channel:c1" onSend={jest.fn().mockResolvedValue('ok')} access={{ ...OPEN_ACCESS, ...over }} {...more} />)

    it('sem poder escrever, o aviso fica no lugar do campo; editar a própria mensagem continua valendo', async () => {
      const view = await withAccess({ disabledReason: FORBIDDEN })
      expect(screen.getByText(FORBIDDEN)).toBeOnTheScreen()
      expect(screen.queryByLabelText('Mensagem para #geral')).toBeNull()
      await view.unmount()
      await withAccess({ disabledReason: FORBIDDEN }, { editing: { id: 'm1', content: 'oi' } })
      expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('oi')
    })

    it('sem poder mandar arquivos: nem microfone nem as opções de anexo', async () => {
      await withAccess({ canAttach: false }, { onCreatePoll: jest.fn() })
      expect(screen.queryByRole('button', { name: 'Gravar áudio' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
      await fireEvent.press(screen.getByRole('button', { name: 'Anexar arquivo' }))
      expect(screen.getByRole('button', { name: 'Criar enquete' })).toBeOnTheScreen()
      expect(screen.queryByRole('button', { name: 'Fotos e vídeos' })).toBeNull()
    })

    it('modo lento: a faixa conta e o Enviar espera a vez', async () => {
      await withAccess({ slowmode: { seconds: 30, exempt: false } })
      expect(screen.getByText('Modo lento: 1 mensagem a cada 30 s')).toBeOnTheScreen()
      await type('oi')
      expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled()
      await act(async () => slowmodeUntil.update('channel:c1', Date.now() + 12_000))
      expect(screen.getByText('Modo lento: aguarde 0:12')).toBeOnTheScreen()
      expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
    })
  })

  it('texto colado que não cabe vira message.txt; passando do limite aos poucos, conta e não envia', async () => {
    jest.mocked(uploadAttachment).mockResolvedValue(uploaded as never)
    await setup(jest.fn())
    await type('veja: ')
    await type(`veja: ${'a'.repeat(4001)}`)
    expect(screen.getByText('message.txt')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe('veja: ')
    await type('a'.repeat(4000))
    expect(screen.getByText('4000/4000')).toBeOnTheScreen()
    await type('a'.repeat(4001))
    expect(screen.getByText('4001/4000')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  })

  describe('Enviar depois', () => {
    const openSchedule = async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Anexar arquivo' }))
      await fireEvent.press(await screen.findByRole('button', { name: 'Enviar depois' }))
    }

    it('agenda o texto com a resposta e esvazia o campo', async () => {
      jest.mocked(createScheduled).mockResolvedValue({} as never)
      const onCancelContext = jest.fn()
      await render(
        <Composer
          label="Mensagem para #geral"
          room="channel:c1"
          onSend={jest.fn()}
          context={{ kind: 'reply', messageId: 'm9', authorName: 'Ana', preview: 'oi' }}
          onCancelContext={onCancelContext}
        />
      )
      await type(' bom dia ')
      await openSchedule()
      await fireEvent.press(screen.getByText('Amanhã às 9 h'))
      await waitFor(() => expect(createScheduled).toHaveBeenCalledWith({ channel_id: 'c1', content: 'bom dia', reply_to_id: 'm9', send_at: expect.any(String) }))
      await waitFor(() => expect(screen.getByLabelText('Mensagem para #geral').props.value).toBe(''))
      expect(onCancelContext).toHaveBeenCalled()
    })

    it('sem texto, diz o que falta e não abre', async () => {
      await setup(jest.fn())
      await openSchedule()
      expect(useToastStore.getState().current?.text).toBe('Escreva a mensagem antes de escolher quando enviar.')
      expect(screen.queryByText('Amanhã às 9 h')).toBeNull()
    })
  })
})

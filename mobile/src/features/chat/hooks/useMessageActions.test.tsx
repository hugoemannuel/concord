import { act, renderHook } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { addReaction, deleteMessage, editMessage, pinMessage, removeReaction } from '../api/messageActions'
import type { Message } from '../api/messages'
import { replyDrafts } from '../store/drafts'
import { useSuperBurstStore } from '../store/superBurstStore'
import { useMessageActions } from './useMessageActions'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../../messageFavorites/api/messageFavorites', () => ({
  addMessageFavorite: jest.fn().mockResolvedValue(undefined),
  removeMessageFavorite: jest.fn().mockRejectedValue(new Error('x')),
  listMessageFavoriteIds: jest.fn()
}))
jest.mock('../api/messageActions', () => ({
  addReaction: jest.fn(),
  removeReaction: jest.fn(),
  editMessage: jest.fn(),
  deleteMessage: jest.fn(),
  pinMessage: jest.fn(),
  unpinMessage: jest.fn()
}))

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'eu', content: 'oi', created_at: '2026-12-01T10:00:00Z', ...over })
const flush = () => act(async () => {})

async function setup(room = { kind: 'channel' as const, id: 'c1' }) {
  let list = [msg()]
  const patchMessage = jest.fn((id: string, change: (m: Message) => Message) => {
    list = list.map((m) => (m.id === id ? change(m) : m))
  })
  const dropMessage = jest.fn()
  const hook = await renderHook(() => useMessageActions({ room, meId: 'eu', patchMessage, dropMessage }))
  return { hook, patchMessage, dropMessage, current: () => list[0] }
}

beforeEach(() => {
  jest.clearAllMocks()
  replyDrafts.store.getState().clear()
  useToastStore.setState({ current: null })
})

describe('useMessageActions', () => {
  it('reagir aparece na hora e chama o servidor', async () => {
    jest.mocked(addReaction).mockResolvedValue(undefined)
    const { hook, current } = await setup()
    await act(async () => hook.result.current.toggleReaction(msg(), '🔥'))
    expect(current().reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['eu'] }])
    expect(addReaction).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1', '🔥', false)
  })

  it('super reação: marca como super, estoura na hora e avisa o servidor', async () => {
    jest.mocked(addReaction).mockResolvedValue(undefined)
    useSuperBurstStore.setState({ bursts: [] })
    const { hook, current } = await setup()
    const mine = msg({ reactions: [{ emoji: '🔥', count: 1, user_ids: ['eu'] }] })
    await act(async () => hook.result.current.toggleReaction(mine, '🔥', 'super'))
    expect(addReaction).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1', '🔥', true)
    expect(current().reactions?.[0].super_user_ids).toEqual(['eu'])
    expect(useSuperBurstStore.getState().bursts).toHaveLength(1)
  })

  it('"Adicionar super reação" abre o seletor já em super; "Encaminhar" guarda a mensagem', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'super-react'))
    expect(hook.result.current.pickerFor?.id).toBe('m1')
    expect(hook.result.current.pickerSuper).toBe(true)
    await act(async () => hook.result.current.openPicker(msg()))
    expect(hook.result.current.pickerSuper).toBe(false)
    await act(async () => hook.result.current.runAction(msg(), 'forward'))
    expect(hook.result.current.forwarding?.id).toBe('m1')
  })

  it('tocar de novo na minha reação tira', async () => {
    jest.mocked(removeReaction).mockResolvedValue(undefined)
    const { hook } = await setup()
    const reacted = msg({ reactions: [{ emoji: '🔥', count: 1, user_ids: ['eu'] }] })
    await act(async () => hook.result.current.toggleReaction(reacted, '🔥'))
    expect(removeReaction).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1', '🔥')
  })

  it('servidor recusa a reação: desfaz e avisa (409 = reações demais)', async () => {
    jest.mocked(addReaction).mockRejectedValue(new ApiError(409, 'x', 'too_many_reactions'))
    const { hook, current } = await setup()
    await act(async () => hook.result.current.toggleReaction(msg(), '🔥'))
    await flush()
    expect(current().reactions).toEqual([])
    expect(useToastStore.getState().current?.text).toBe('Sua reação não foi adicionada porque esta mensagem já tem reações demais.')
  })

  it('tirar a minha super reação e o servidor recusar: ela volta como super', async () => {
    jest.mocked(removeReaction).mockRejectedValue(new Error('rede'))
    const { hook, current } = await setup()
    const boosted = msg({ reactions: [{ emoji: '🔥', count: 1, user_ids: ['eu'], super_user_ids: ['eu'] }] })
    await act(async () => hook.result.current.toggleReaction(boosted, '🔥'))
    await flush()
    expect(current().reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['eu'], super_user_ids: ['eu'] }])
  })

  it('a 21ª reação diferente nem vai ao servidor', async () => {
    const { hook } = await setup()
    const full = msg({ reactions: Array.from({ length: 20 }, (_, i) => ({ emoji: `e${i}`, count: 1, user_ids: ['x'] })) })
    await act(async () => hook.result.current.toggleReaction(full, 'novo'))
    expect(addReaction).not.toHaveBeenCalled()
    expect(useToastStore.getState().current?.tone).toBe('error')
  })

  it('responder e editar não andam juntos', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'reply'))
    expect(hook.result.current.replyTo?.id).toBe('m1')
    await act(async () => hook.result.current.runAction(msg(), 'edit'))
    expect(hook.result.current.replyTo).toBeNull()
    expect(hook.result.current.editing?.id).toBe('m1')
  })

  it('salvar a edição troca o texto e sai do modo de edição', async () => {
    jest.mocked(editMessage).mockResolvedValue(msg({ content: 'oi editado', edited_at: '2026-12-01T10:05:00Z' }))
    const { hook, current } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'edit'))
    let failure: string | null = 'nada'
    await act(async () => {
      failure = await hook.result.current.submitEdit('  oi editado ')
    })
    expect(failure).toBeNull()
    expect(editMessage).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1', 'oi editado')
    expect(current().edited_at).toBe('2026-12-01T10:05:00Z')
    expect(hook.result.current.editing).toBeNull()
  })

  it('edição vazia não salva; falha diz o motivo e mantém o modo de edição', async () => {
    jest.mocked(editMessage).mockRejectedValue(new ApiError(404, 'x'))
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'edit'))
    expect(await hook.result.current.submitEdit('   ')).toBe('A mensagem não pode ficar vazia.')
    let failure: string | null = null
    await act(async () => {
      failure = await hook.result.current.submitEdit('outro texto')
    })
    expect(failure).toBe('Essa mensagem não existe mais.')
    expect(hook.result.current.editing?.id).toBe('m1')
  })

  it('mensagem com foto: dá para apagar a legenda', async () => {
    jest.mocked(editMessage).mockResolvedValue(msg({ content: '' }))
    const { hook } = await setup()
    const photo = msg({ attachments: [{ id: 'a1', kind: 'image', content_type: 'image/png', filename: 'a.png', size_bytes: 1 }] })
    await act(async () => hook.result.current.runAction(photo, 'edit'))
    await act(async () => void (await hook.result.current.submitEdit('')))
    expect(editMessage).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1', '')
    expect(hook.result.current.editing).toBeNull()
  })

  it('a resposta em andamento é da sala: sair e voltar não perde; apagar a mensagem respondida cancela', async () => {
    jest.mocked(deleteMessage).mockResolvedValue(undefined)
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'reply'))
    await hook.unmount()
    const { hook: again } = await setup()
    expect(again.result.current.replyTo?.id).toBe('m1')
    await act(async () => again.result.current.runAction(msg(), 'delete'))
    await act(async () => again.result.current.confirmDelete())
    expect(again.result.current.replyTo).toBeNull()
  })

  it('excluir pede confirmação e tira da lista depois do servidor', async () => {
    jest.mocked(deleteMessage).mockResolvedValue(undefined)
    const { hook, dropMessage } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'delete'))
    expect(hook.result.current.deleting?.id).toBe('m1')
    expect(deleteMessage).not.toHaveBeenCalled()
    await act(async () => hook.result.current.confirmDelete())
    expect(deleteMessage).toHaveBeenCalledWith({ kind: 'channel', id: 'c1' }, 'm1')
    expect(dropMessage).toHaveBeenCalledWith('m1')
  })

  it('fixar marca na hora e avisa', async () => {
    jest.mocked(pinMessage).mockResolvedValue(undefined)
    const { hook, current } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'pin'))
    await flush()
    expect(pinMessage).toHaveBeenCalledWith('c1', 'm1')
    expect(current().pinned_at).toBeTruthy()
    expect(useToastStore.getState().current?.text).toBe('Mensagem fixada com sucesso!')
  })

  it('copiar põe o texto na área de transferência', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg({ content: 'texto **cru**' }), 'copy'))
    await flush()
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('texto **cru**')
    expect(useToastStore.getState().current?.text).toBe('Texto copiado.')
  })

  it('favoritar avisa que entrou; falhar ao tirar avisa o erro', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'favorite'))
    await flush()
    expect(useToastStore.getState().current?.text).toBe('Mensagem adicionada às favoritas.')
    await act(async () => hook.result.current.runAction(msg(), 'unfavorite'))
    await flush()
    expect(useToastStore.getState().current).toEqual(expect.objectContaining({ text: 'Não foi possível remover das favoritas.', tone: 'error' }))
  })

  it('Adicionar reação abre o seletor de emoji da mensagem', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.runAction(msg(), 'react'))
    expect(hook.result.current.pickerFor?.id).toBe('m1')
  })
})

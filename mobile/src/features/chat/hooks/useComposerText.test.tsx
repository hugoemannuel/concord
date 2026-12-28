import { act, renderHook } from '@testing-library/react-native'
import { realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { mentionPicks, textDrafts } from '../store/drafts'
import { useComposerText } from './useComposerText'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() } }))

const directory: MentionDirectory = {
  people: [
    { username: 'ana', display_name: 'Ana', nickname: 'Aninha' },
    { username: 'hugo', display_name: 'Eu' }
  ],
  labels: {},
  roles: [{ id: 'r1', name: 'Mods', color: null, position: 1, mentionable: true, is_default: false }],
  roleColors: {}
}

async function setup(canMentionEveryone = false) {
  return renderHook(() => useComposerText({ room: 'channel:c1', directory, canMentionEveryone }))
}

/** Digita como o teclado: o texto muda e o cursor vai para o fim. */
async function type(hook: Awaited<ReturnType<typeof setup>>, text: string) {
  await act(async () => hook.result.current.change(text))
  await act(async () => hook.result.current.select(text.length))
}

beforeEach(() => {
  jest.clearAllMocks()
  textDrafts.store.getState().clear()
  mentionPicks.store.getState().clear()
  useAuthStore.setState({ user: { id: 'eu', username: 'hugo' } as never })
})

describe('useComposerText', () => {
  it('"@an" sugere a pessoa (não eu) e escolher escreve o @nick com espaço', async () => {
    const hook = await setup()
    await type(hook, 'oi @an')
    expect(hook.result.current.suggestions.map((s) => s.username)).toEqual(['ana'])
    await act(async () => hook.result.current.pick(hook.result.current.suggestions[0]))
    expect(hook.result.current.text).toBe('oi @ana ')
    expect(hook.result.current.suggestions).toEqual([])
  })

  it('só "@": as pessoas, sem @all para quem não pode', async () => {
    const hook = await setup()
    await type(hook, '@')
    expect(hook.result.current.suggestions.map((s) => s.username)).toEqual(['ana'])
  })

  it('com Mencionar todos, "@a" traz @all no topo', async () => {
    const hook = await setup(true)
    await type(hook, '@a')
    expect(hook.result.current.suggestions[0]).toEqual(expect.objectContaining({ kind: 'everyone', username: 'all' }))
  })

  it('cargo escolhido na lista vai no mention_role_ids', async () => {
    const hook = await setup()
    await type(hook, 'chama @mo')
    const role = hook.result.current.suggestions.find((s) => s.kind === 'role')!
    await act(async () => hook.result.current.pick(role))
    expect(hook.result.current.roleIdsFor(hook.result.current.text)).toEqual(['r1'])
  })

  it('digitar avisa a sala; enviar manda stop e limpa o campo', async () => {
    const hook = await setup()
    await type(hook, 'oi')
    expect(realtime.sendEvent).toHaveBeenCalledWith('typing', { room: 'channel:c1' })
    await act(async () => hook.result.current.sent())
    expect(realtime.sendEvent).toHaveBeenLastCalledWith('typing:stop', { room: 'channel:c1' })
    expect(hook.result.current.text).toBe('')
  })

  it('replace troca o texto sem avisar que estou digitando (edição, comando)', async () => {
    const hook = await setup()
    await act(async () => hook.result.current.replace('/play'))
    expect(hook.result.current.text).toBe('/play')
    expect(realtime.sendEvent).not.toHaveBeenCalled()
  })

  it('sair da sala e voltar: o rascunho continua, e o de uma sala não passa para a outra', async () => {
    const first = await setup()
    await type(first, 'ainda escrevendo')
    await first.unmount()
    const again = await setup()
    expect(again.result.current.text).toBe('ainda escrevendo')
    const other = await renderHook(() => useComposerText({ room: 'channel:c2' }))
    expect(other.result.current.text).toBe('')
  })

  it('emoji entra onde está o cursor, e o seguinte vem logo depois', async () => {
    const hook = await setup()
    await type(hook, 'oi gente')
    await act(async () => hook.result.current.select(2))
    let caret = 0
    await act(async () => {
      caret = hook.result.current.insert('👍')
    })
    expect(hook.result.current.text).toBe('oi👍 gente')
    expect(caret).toBe(4)
    await act(async () => void hook.result.current.insert('🔥'))
    expect(hook.result.current.text).toBe('oi👍🔥 gente')
  })

  it('editando: o campo mostra a mensagem e o rascunho volta no fim, sem o que foi editado', async () => {
    type Props = { editing: { id: string; content: string } | null }
    const hook = await renderHook((p: Props) => useComposerText({ room: 'channel:c1', editing: p.editing }), { initialProps: { editing: null } as Props })
    await act(async () => hook.result.current.change('rascunho'))
    await hook.rerender({ editing: { id: 'm1', content: 'texto antigo' } })
    expect(hook.result.current.text).toBe('texto antigo')
    await act(async () => hook.result.current.change('texto novo'))
    expect(hook.result.current.text).toBe('texto novo')
    expect(textDrafts.get('channel:c1')).toBe('rascunho')
    await hook.rerender({ editing: null })
    expect(hook.result.current.text).toBe('rascunho')
    await hook.rerender({ editing: { id: 'm1', content: 'texto antigo' } })
    expect(hook.result.current.text).toBe('texto antigo')
  })
})

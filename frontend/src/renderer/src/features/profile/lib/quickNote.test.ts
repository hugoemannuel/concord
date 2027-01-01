import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  save: vi.fn(async () => true),
  reset: vi.fn(async () => true),
  open: vi.fn(),
  remove: vi.fn(async () => {}),
  target: vi.fn()
}))
vi.mock('../store/meActions', () => ({ saveMyNote: h.save, resetMyServerNote: h.reset }))
vi.mock('../../noteMusic/lib/target', () => ({ noteMusicTarget: h.target }))
vi.mock('../../noteMusic/store/noteMusicEditorStore', () => ({ useNoteMusicEditor: { getState: () => ({ open: h.open }) } }))

import { quickNoteFor } from './quickNote'

const card = { openServerId: null, showingGlobal: false }
const inServer = { openServerId: 's1', profile: { status_text: 'aqui' }, showingGlobal: false }

beforeEach(() => {
  vi.clearAllMocks()
  h.target.mockReturnValue({ remove: h.remove })
})

describe('quickNoteFor', () => {
  it('no cartão dos outros não dá para editar', () => {
    expect(quickNoteFor(false, card, '', vi.fn())).toBeUndefined()
  })

  it('escolher a música fecha o cartão e leva o texto digitado', () => {
    const close = vi.fn()
    quickNoteFor(true, card, 'salvo', close)!.music!.onPick('rascunho')
    expect(h.target).toHaveBeenCalledWith({ kind: 'global' }, 'rascunho', 'salvo')
    expect(close).toHaveBeenCalledTimes(1)
    expect(h.open).toHaveBeenCalledWith(h.target.mock.results[0].value)
  })

  it('no servidor, tudo vale para a nota de lá', async () => {
    const note = quickNoteFor(true, inServer, 'aqui', vi.fn())!
    const scope = { kind: 'server', serverId: 's1', hasOverride: true }
    await note.onSave('novo')
    expect(h.save).toHaveBeenCalledWith('novo', scope)
    await note.onResetToGlobal!()
    expect(h.reset).toHaveBeenCalledWith('s1')
    await note.music!.onRemove()
    expect(h.target).toHaveBeenCalledWith(scope, 'aqui', 'aqui')
    expect(h.remove).toHaveBeenCalledTimes(1)
  })
})

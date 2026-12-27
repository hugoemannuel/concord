import { clearNoteAction, noteEditorState, noteScopeFromCard, noteScopeKey, sanitizeNoteInput, type NoteScope } from './noteEditor'

const GLOBAL: NoteScope = { kind: 'global' }

describe('noteScopeFromCard', () => {
  it('usa escopo global fora de servidor, sem perfil do servidor ou vendo o global', () => {
    expect(noteScopeFromCard({ showingGlobal: false })).toEqual(GLOBAL)
    expect(noteScopeFromCard({ serverId: 's1', showingGlobal: false })).toEqual(GLOBAL)
    expect(noteScopeFromCard({ serverId: 's1', own: { status_text: 'local' }, showingGlobal: true })).toEqual(GLOBAL)
  })

  it('usa escopo do servidor quando o perfil dele está ativo e detecta sobrescrita', () => {
    expect(noteScopeFromCard({ serverId: 's1', own: { bio: 'daqui' } as never, showingGlobal: false })).toEqual({
      kind: 'server',
      serverId: 's1',
      hasOverride: false
    })
    expect(noteScopeFromCard({ serverId: 's1', own: { status_text: 'daqui' }, showingGlobal: false })).toEqual({
      kind: 'server',
      serverId: 's1',
      hasOverride: true
    })
    expect(noteScopeFromCard({ serverId: 's1', own: { status_text: null }, showingGlobal: false })).toEqual({
      kind: 'server',
      serverId: 's1',
      hasOverride: false
    })
  })
})

describe('noteScopeKey, sanitizeNoteInput e clearNoteAction', () => {
  it('diferencia global e servidor e remove quebras de linha', () => {
    expect(noteScopeKey(GLOBAL)).toBe('global')
    expect(noteScopeKey({ kind: 'server', serverId: 's1', hasOverride: true })).toBe('server:s1:1')
    expect(sanitizeNoteInput('oi\nmundo\r\n!')).toBe('oi mundo !')
    expect(clearNoteAction('')).toBe('clear-draft')
    expect(clearNoteAction('   ')).toBe('clear-draft')
    expect(clearNoteAction('salva')).toBe('save-empty')
  })
})

describe('noteEditorState', () => {
  it('calcula contador, alteração, limpar e título', () => {
    expect(noteEditorState('', '', GLOBAL)).toMatchObject({
      title: 'Nota',
      count: 0,
      overLimit: false,
      canSave: false,
      canClear: false,
      canResetToGlobal: false
    })
    expect(noteEditorState('  🎮 oi  ', '', GLOBAL)).toMatchObject({
      trimmed: '🎮 oi',
      count: 4,
      canSave: true,
      canClear: true
    })
    expect(noteEditorState('oi', 'oi', { kind: 'server', serverId: 's1', hasOverride: true })).toMatchObject({
      title: 'Nota neste servidor',
      canSave: false,
      canClear: true,
      canResetToGlobal: true
    })
  })

  it('valida limite de 128 runas', () => {
    const exact = `${'ç'.repeat(127)}🎮`
    expect(noteEditorState(exact, '', GLOBAL)).toMatchObject({ count: 128, overLimit: false, canSave: true })
    expect(noteEditorState(`${exact}!`, '', GLOBAL)).toMatchObject({
      count: 129,
      overLimit: true,
      error: 'Até 128 caracteres.',
      canSave: false
    })
  })
})

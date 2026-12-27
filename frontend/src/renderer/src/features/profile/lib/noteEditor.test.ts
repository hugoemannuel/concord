import { describe, expect, it } from 'vitest'
import {
  clearNoteAction,
  noteEditorState,
  noteKeyAction,
  noteScopeFromCard,
  noteScopeKey,
  sanitizeNoteInput,
  type NoteScope
} from './noteEditor'

const GLOBAL: NoteScope = { kind: 'global' }

describe('noteScopeFromCard', () => {
  it('usa escopo global fora de servidor, sem perfil do servidor ou vendo o global', () => {
    expect(noteScopeFromCard({ openServerId: null, showingGlobal: false })).toEqual(GLOBAL)
    expect(noteScopeFromCard({ openServerId: 's1', profile: undefined, showingGlobal: false })).toEqual(GLOBAL)
    expect(
      noteScopeFromCard({
        openServerId: 's1',
        profile: { status_text: 'local' },
        showingGlobal: true
      })
    ).toEqual(GLOBAL)
  })

  it('usa escopo do servidor quando o perfil dele está ativo e detecta sobrescrita', () => {
    expect(
      noteScopeFromCard({ openServerId: 's1', profile: {}, showingGlobal: false })
    ).toEqual({ kind: 'server', serverId: 's1', hasOverride: false })
    expect(
      noteScopeFromCard({ openServerId: 's1', profile: { status_text: 'daqui' }, showingGlobal: false })
    ).toEqual({ kind: 'server', serverId: 's1', hasOverride: true })
    expect(
      noteScopeFromCard({ openServerId: 's1', profile: { status_text: '' }, showingGlobal: false })
    ).toEqual({ kind: 'server', serverId: 's1', hasOverride: true })
    expect(
      noteScopeFromCard({ openServerId: 's1', profile: { status_text: null }, showingGlobal: false })
    ).toEqual({ kind: 'server', serverId: 's1', hasOverride: false })
  })
})

describe('noteScopeKey', () => {
  it('diferencia global de cada servidor e estado de sobrescrita', () => {
    expect(noteScopeKey(GLOBAL)).toBe('global')
    expect(noteScopeKey({ kind: 'server', serverId: 's1', hasOverride: false })).toBe('server:s1:0')
    expect(noteScopeKey({ kind: 'server', serverId: 's1', hasOverride: true })).toBe('server:s1:1')
  })
})

describe('sanitizeNoteInput', () => {
  it('remove quebras de linha preservando o texto em uma linha', () => {
    expect(sanitizeNoteInput('oi\nmundo\r\n!')).toBe('oi mundo !')
    expect(sanitizeNoteInput('sem quebra')).toBe('sem quebra')
  })
})

describe('noteEditorState', () => {
  it('calcula contador, alteração, limpar e título no escopo global', () => {
    expect(noteEditorState('', '', GLOBAL)).toEqual({
      title: 'Nota',
      trimmed: '',
      count: 0,
      overLimit: false,
      error: undefined,
      changed: false,
      canSave: false,
      canClear: false,
      canResetToGlobal: false
    })

    expect(noteEditorState('  🎮 oi  ', '', GLOBAL)).toMatchObject({
      trimmed: '🎮 oi',
      count: 4,
      overLimit: false,
      changed: true,
      canSave: true,
      canClear: true,
      canResetToGlobal: false
    })

    expect(noteEditorState('oi', 'oi', GLOBAL)).toMatchObject({
      changed: false,
      canSave: false,
      canClear: true
    })
  })

  it('valida limite de 128 caracteres contando runas (emoji = 1)', () => {
    const exact = `${'ç'.repeat(127)}🎮`
    expect(noteEditorState(exact, '', GLOBAL)).toMatchObject({
      count: 128,
      overLimit: false,
      error: undefined,
      canSave: true
    })

    const over = `${exact}!`
    expect(noteEditorState(over, '', GLOBAL)).toMatchObject({
      count: 129,
      overLimit: true,
      error: 'Até 128 caracteres.',
      canSave: false
    })
  })

  it('habilita "Usar nota global" apenas em servidor com sobrescrita', () => {
    const withoutOverride: NoteScope = { kind: 'server', serverId: 's1', hasOverride: false }
    const withOverride: NoteScope = { kind: 'server', serverId: 's1', hasOverride: true }

    expect(noteEditorState('oi', 'oi', withoutOverride)).toMatchObject({
      title: 'Nota neste servidor',
      canResetToGlobal: false
    })
    expect(noteEditorState('oi', 'oi', withOverride)).toMatchObject({
      title: 'Nota neste servidor',
      canResetToGlobal: true
    })
  })
})

describe('noteKeyAction e clearNoteAction', () => {
  it('mapeia teclas Escape e Enter respeitando shiftKey, canSave e busy', () => {
    expect(noteKeyAction('Escape', false, false, false)).toBe('close')
    expect(noteKeyAction('Escape', false, true, true)).toBeNull()
    expect(noteKeyAction('Enter', false, true, false)).toBe('save')
    expect(noteKeyAction('Enter', true, true, false)).toBeNull()
    expect(noteKeyAction('Enter', false, false, false)).toBeNull()
    expect(noteKeyAction('Enter', false, true, true)).toBeNull()
    expect(noteKeyAction('a', false, true, false)).toBeNull()
  })

  it('decide se limpar salva vazio ou só zera o rascunho', () => {
    expect(clearNoteAction('')).toBe('clear-draft')
    expect(clearNoteAction('   ')).toBe('clear-draft')
    expect(clearNoteAction('salva')).toBe('save-empty')
  })
})

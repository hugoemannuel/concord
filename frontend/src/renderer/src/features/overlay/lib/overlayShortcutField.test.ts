import { describe, expect, it } from 'vitest'
import { overlayRecordingStep, overlayShortcutHelp, overlayShortcutWarnings } from './overlayShortcutField'

describe('overlayRecordingStep', () => {
  it('só modificador espera; o resto termina', () => {
    expect(overlayRecordingStep({ kind: 'pending' })).toEqual({ wait: true })
    expect(overlayRecordingStep({ kind: 'ok', accelerator: 'Delete' })).toEqual({
      wait: false,
      shortcut: 'Delete'
    })
    expect(overlayRecordingStep({ kind: 'cancel' })).toEqual({ wait: false })
    expect(overlayRecordingStep({ kind: 'invalid', message: 'x' })).toEqual({ wait: false, error: 'x' })
  })

  it('tecla segurada (repetição): ignora', () => {
    expect(overlayRecordingStep({ kind: 'ok', accelerator: 'Enter' }, true)).toEqual({ wait: true })
  })
})

describe('overlayShortcutHelp', () => {
  it('gravando: qualquer tecla; parado: o que o atalho faz, com o nome legível', () => {
    expect(overlayShortcutHelp('Shift+Tab', true)).toBe('Aperte a tecla ou a combinação. Esc cancela.')
    expect(overlayShortcutHelp('PageDown', false)).toBe(
      'Durante o jogo, Page Down liga o modo de mover e redimensionar o overlay (Page Down ou Esc para sair).'
    )
  })
})

describe('overlayShortcutWarnings', () => {
  it('em uso por outro programa', () => {
    expect(overlayShortcutWarnings('Ctrl+Shift+O', true)).toEqual([
      'Atalho em uso por outro programa — escolha outro'
    ])
  })

  it('tecla sem Ctrl/Alt/Win: avisa que ela não chega ao jogo com o overlay à vista', () => {
    expect(overlayShortcutWarnings('T', false)).toEqual([
      'Enquanto o overlay aparece, essa tecla não chega ao jogo.'
    ])
    expect(overlayShortcutWarnings('Shift+T', false)).toHaveLength(1)
    expect(overlayShortcutWarnings('F10', false)).toHaveLength(1)
  })

  it('o padrão (Shift+Tab) já tem a nota da Steam: sem aviso a mais', () => {
    expect(overlayShortcutWarnings('Shift+Tab', false)).toEqual([])
  })

  it('combinação com Ctrl/Alt livre: nada a avisar', () => {
    expect(overlayShortcutWarnings('Ctrl+Shift+O', false)).toEqual([])
    expect(overlayShortcutWarnings('Alt+F10', false)).toEqual([])
  })
})

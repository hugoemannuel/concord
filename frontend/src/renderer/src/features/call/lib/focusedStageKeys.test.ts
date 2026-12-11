import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dispatchFocusedStageKey,
  focusedStageKeyAction,
  isStageKeyboardBlocked
} from './focusedStageKeys'

describe('isStageKeyboardBlocked', () => {
  it('bloqueia em inputs, contentEditable, fullscreen ou com modal aberto', () => {
    expect(isStageKeyboardBlocked({ tagName: 'INPUT' })).toBe(true)
    expect(isStageKeyboardBlocked({ tagName: 'TEXTAREA' })).toBe(true)
    expect(isStageKeyboardBlocked({ tagName: 'SELECT' })).toBe(true)
    expect(isStageKeyboardBlocked({ isContentEditable: true })).toBe(true)
    expect(isStageKeyboardBlocked({ hasFullscreen: true })).toBe(true)
    expect(isStageKeyboardBlocked({ hasDialog: true })).toBe(true)
    expect(isStageKeyboardBlocked({ tagName: 'DIV' })).toBe(false)
  })
})

describe('dispatchFocusedStageKey', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('aciona setFocused e preventDefault quando permitido e ignora quando desenhando', () => {
    vi.stubGlobal('document', {
      activeElement: { tagName: 'DIV', isContentEditable: false },
      fullscreenElement: null,
      querySelector: () => null
    })
    const preventDefault = vi.fn()
    const setFocused = vi.fn()
    dispatchFocusedStageKey(
      { key: 'Escape', preventDefault },
      { watchedIds: ['u1'], focusedId: 'u1', drawing: false, setFocused }
    )
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(setFocused).toHaveBeenCalledWith(null)

    dispatchFocusedStageKey(
      { key: 'ArrowRight', preventDefault },
      { watchedIds: ['u1', 'u2'], focusedId: 'u1', drawing: true, setFocused }
    )
    expect(setFocused).toHaveBeenCalledTimes(1)
  })
})

describe('focusedStageKeyAction', () => {
  it('Escape sai do modo foco quando não bloqueado', () => {
    expect(
      focusedStageKeyAction({
        key: 'Escape',
        watchedIds: ['u1', 'u2'],
        focusedId: 'u1',
        blocked: false
      })
    ).toEqual({ type: 'exit' })
  })

  it('ArrowRight e ArrowLeft navegam ciclicamente entre lives assistidas', () => {
    expect(
      focusedStageKeyAction({
        key: 'ArrowRight',
        watchedIds: ['u1', 'u2', 'u3'],
        focusedId: 'u3',
        blocked: false
      })
    ).toEqual({ type: 'focus', userId: 'u1' })

    expect(
      focusedStageKeyAction({
        key: 'ArrowLeft',
        watchedIds: ['u1', 'u2', 'u3'],
        focusedId: 'u1',
        blocked: false
      })
    ).toEqual({ type: 'focus', userId: 'u3' })
  })

  it('ignora setas com apenas 1 live assistida ou quando bloqueado', () => {
    expect(
      focusedStageKeyAction({
        key: 'ArrowRight',
        watchedIds: ['u1'],
        focusedId: 'u1',
        blocked: false
      })
    ).toBeNull()

    expect(
      focusedStageKeyAction({
        key: 'Escape',
        watchedIds: ['u1', 'u2'],
        focusedId: 'u1',
        blocked: true
      })
    ).toBeNull()
  })
})

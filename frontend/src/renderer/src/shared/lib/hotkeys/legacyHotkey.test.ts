import { describe, expect, it } from 'vitest'
import { normalizeLegacyHotkey } from './legacyHotkey'

describe('normalizeLegacyHotkey (atalhos salvos pela mesa de áudio antiga)', () => {
  it('o que já era canônico fica igual', () => {
    for (const saved of ['F2', 'Alt+1', 'Ctrl+Alt+K', 'Alt+Space', 'Ctrl+Enter', 'Alt+PageUp'])
      expect(normalizeLegacyHotkey(saved)).toBe(saved)
  })

  it('nome de tecla do navegador vira o do atalho', () => {
    expect(normalizeLegacyHotkey('Alt+ArrowUp')).toBe('Alt+Up')
    expect(normalizeLegacyHotkey('Ctrl+CapsLock')).toBe('Ctrl+Capslock')
    expect(normalizeLegacyHotkey('alt+k')).toBe('Alt+K')
  })

  it('Shift+número salvo pelo símbolo volta a ser o número', () => {
    expect(normalizeLegacyHotkey('Ctrl+Shift+!')).toBe('Ctrl+Shift+1')
    expect(normalizeLegacyHotkey('Alt+Shift+@')).toBe('Alt+Shift+2')
    expect(normalizeLegacyHotkey('Alt+Shift+(')).toBe('Alt+Shift+9')
    // Sem Shift o símbolo continua símbolo.
    expect(normalizeLegacyHotkey('Ctrl+!')).toBe('Ctrl+!')
  })

  it('o "+" salvo como caractere vira Plus', () => {
    expect(normalizeLegacyHotkey('Ctrl+Shift++')).toBe('Ctrl+Shift+Plus')
  })

  it('Option do Mac salvo pelo caractere (Alt+Å, Alt+¡) não vale mais: a captura nova lê a posição', () => {
    expect(normalizeLegacyHotkey('Alt+Å')).toBeNull()
    expect(normalizeLegacyHotkey('Alt+¡')).toBeNull()
    // Ç do ABNT2 continua, com ou sem Alt.
    expect(normalizeLegacyHotkey('Ctrl+Ç')).toBe('Ctrl+Ç')
    expect(normalizeLegacyHotkey('Alt+Ç')).toBe('Alt+Ç')
  })

  it('nomes de mídia do navegador', () => {
    expect(normalizeLegacyHotkey('Ctrl+AudioVolumeUp')).toBe('Ctrl+VolumeUp')
    expect(normalizeLegacyHotkey('Alt+MediaTrackNext')).toBe('Alt+MediaNextTrack')
  })

  it('o que não vira atalho: null', () => {
    expect(normalizeLegacyHotkey('Alt+Dead')).toBeNull()
    expect(normalizeLegacyHotkey('Ctrl+Unidentified')).toBeNull()
    expect(normalizeLegacyHotkey('')).toBeNull()
  })
})

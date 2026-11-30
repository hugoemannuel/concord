import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { NAMEPLATE_MODES, decorationBox, mediaLayers, resolveNameplateMode } from './cosmetics'

// Lê a lista de modos do Go: se alguém adicionar um modo só de um lado, quebra aqui.
function goModes(): string[] {
  const file = fileURLToPath(
    new URL('../../../../../../../backend/internal/cosmetics/cosmetics.go', import.meta.url)
  )
  const body = /var Modes = \[\]string\{([^}]*)\}/.exec(readFileSync(file, 'utf8'))?.[1] ?? ''
  return Array.from(body.matchAll(/"([a-z]+)"/g), (m) => m[1])
}

const API = 'http://host/api'

describe('faixa e moldura', () => {
  it('os modos da faixa são os do backend', () => {
    expect([...NAMEPLATE_MODES]).toEqual(goModes())
  })

  it('modo desconhecido vira desligada', () => {
    expect(resolveNameplateMode('x')).toBe('off')
    expect(resolveNameplateMode(undefined)).toBe('off')
    expect(resolveNameplateMode('banner')).toBe('banner')
  })

  it('a moldura tem 1,25× o avatar, centralizada e sem máscara circular rígida', () => {
    expect(decorationBox(32)).toEqual({ side: 40, offset: -4 })
    expect(decorationBox(80)).toEqual({ side: 100, offset: -10 })

    const mainCss = readFileSync(
      fileURLToPath(new URL('../../../assets/main.css', import.meta.url)),
      'utf8'
    )
    expect(mainCss).toMatch(/\[data-decoration\]\s*\{[\s\S]*?object-fit:\s*contain/)
    expect(mainCss).not.toMatch(/\[data-decoration\]\s*\{[\s\S]*?mask-image:/)
    expect(mainCss).not.toMatch(/\[data-decoration\]\s*\{[\s\S]*?border-radius:/)
  })

  describe('mediaLayers', () => {
    const anim = '/api/decorations/a_fumaca_neon?v=1'
    const stat = '/api/decorations/anel_dourado?v=1'

    it('sem URL não desenha nada', () => {
      expect(mediaLayers(null, API, { animate: 'hover', active: true })).toEqual({
        still: null,
        moving: null
      })
    })
    it('animada parada: só o /static, mesmo com hover desligado', () => {
      expect(mediaLayers(anim, API, { animate: 'hover', active: false })).toEqual({
        still: 'http://host/api/decorations/a_fumaca_neon/static?v=1',
        moving: null
      })
    })
    it('animada com hover: o parado e o animado por cima', () => {
      expect(mediaLayers(anim, API, { animate: 'hover', active: true })).toEqual({
        still: 'http://host/api/decorations/a_fumaca_neon/static?v=1',
        moving: 'http://host/api/decorations/a_fumaca_neon?v=1'
      })
    })
    it('always: o animado direto, sem camada extra', () => {
      expect(mediaLayers(anim, API, { animate: 'always', active: false })).toEqual({
        still: 'http://host/api/decorations/a_fumaca_neon?v=1',
        moving: null
      })
    })
    it('never: parado mesmo com hover', () => {
      expect(mediaLayers(anim, API, { animate: 'never', active: true }).moving).toBeNull()
    })
    it('imagem parada nunca ganha a camada animada', () => {
      expect(mediaLayers(stat, API, { animate: 'hover', active: true })).toEqual({
        still: 'http://host/api/decorations/anel_dourado?v=1',
        moving: null
      })
    })
  })
})

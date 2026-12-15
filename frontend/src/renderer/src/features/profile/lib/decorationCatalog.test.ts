import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  DECORATION_CATEGORIES,
  DECORATION_PRESETS,
  decorationById,
  decorationStillUrl,
  decorationUrl,
  filterDecorations,
  groupDecorationsByCategory,
  surpriseDecoration
} from './decorationCatalog'

function goPresets(): { id: string; animated: boolean }[] {
  const file = fileURLToPath(
    new URL('../../../../../../../backend/internal/cosmetics/decorations.go', import.meta.url)
  )
  const text = readFileSync(file, 'utf8')
  const matches = text.matchAll(/\{ID:\s*"([a-z0-9_]+)",\s*Animated:\s*(true|false)\}/g)
  return Array.from(matches, (m) => ({ id: m[1], animated: m[2] === 'true' }))
}

describe('decorationCatalog', () => {
  it('bate 1:1 com o catálogo do backend (IDs e flag animated)', () => {
    const front = DECORATION_PRESETS.map((p) => ({ id: p.id, animated: p.animated }))
    expect(front).toEqual(goPresets())
    expect(front).toHaveLength(255)
    expect(front.filter((p) => p.animated)).toHaveLength(214)
    expect(front.filter((p) => !p.animated)).toHaveLength(41)
    expect(DECORATION_CATEGORIES).toHaveLength(15)
    expect(DECORATION_CATEGORIES.at(-1)).toEqual({ id: 'natal', label: 'Natal' })
  })

  it('todos os WebPs (e -still das animadas) existem na pasta do backend', () => {
    const dir = fileURLToPath(
      new URL('../../../../../../../backend/assets/decorations', import.meta.url)
    )
    const missing: string[] = []
    for (const preset of DECORATION_PRESETS) {
      if (!existsSync(`${dir}/${preset.id}.webp`)) missing.push(`${preset.id}.webp`)
      if (preset.animated && !existsSync(`${dir}/${preset.id}-still.webp`)) {
        missing.push(`${preset.id}-still.webp`)
      }
    }
    expect(missing).toEqual([])
  })

  it('resolve URLs animadas e estáticas corretamente', () => {
    expect(decorationUrl('fumaca_neon')).toBe('/api/decorations/a_fumaca_neon?v=5')
    expect(decorationStillUrl('fumaca_neon')).toBe('/api/decorations/a_fumaca_neon/static?v=5')
    expect(decorationUrl('anel_dourado')).toBe('/api/decorations/anel_dourado?v=5')
    expect(decorationStillUrl('anel_dourado')).toBe('/api/decorations/anel_dourado?v=5')
    expect(decorationUrl('none')).toBeNull()
    expect(decorationById('inexistente')).toBeUndefined()
  })

  it('filtra por busca sem acento, por animadas e por categoria', () => {
    const flames = filterDecorations('chapeu')
    expect(flames.some((p) => p.id === 'luffy_chapeu_palha')).toBe(true)

    const animOnly = filterDecorations('', 'animated')
    expect(animOnly).toHaveLength(214)

    const cute = filterDecorations('', 'fofo')
    expect(cute).toHaveLength(21)

    const sweet = filterDecorations('', 'docura_encanto')
    expect(sweet).toHaveLength(20)
    expect(groupDecorationsByCategory(sweet)[0].label).toBe('Doçura & Encanto')

    const retro = filterDecorations('', 'retro')
    expect(retro).toHaveLength(11)

    const legends = filterDecorations('', 'lendas_anime')
    expect(legends).toHaveLength(47)

    const japan = filterDecorations('', 'cultura_japonesa')
    expect(japan).toHaveLength(12)

    const natal = filterDecorations('', 'natal')
    expect(natal.map((p) => p.id)).toEqual([
      'natal_gorro', 'natal_guirlanda', 'natal_pisca_pisca', 'natal_bengala_doce',
      'natal_flocos', 'natal_rena', 'natal_bolas', 'natal_laco'
    ])
    expect(filterDecorations('gorro').some((p) => p.id === 'natal_gorro')).toBe(true)

    const grouped = groupDecorationsByCategory(retro)
    expect(grouped).toHaveLength(1)
    expect(grouped[0].label).toBe('Retrô & Pixel Art')
  })

  it('surpriseDecoration sorteia um preset diferente do atual', () => {
    const picked = surpriseDecoration('fumaca_neon', () => 0)
    expect(picked.id).not.toBe('fumaca_neon')
    expect(decorationById(picked.id)).toBeDefined()
  })
})

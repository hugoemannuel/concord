import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contrastRatio } from '../../../shared/lib/contrast'
import type { ColorName } from '../../../shared/theme/tokens'
import { flatten } from './colorMath'
import { PRESET_COLORS } from './presetColors'

const css = readFileSync(join(__dirname, '../../../../../frontend/src/renderer/src/assets/theme.css'), 'utf8')

/** Os tokens de um tema no CSS do desktop (os blocos em que ele aparece, na ordem). */
function cssTokens(id: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, selector, body] of css.matchAll(/((?:(?::root|\[data-theme='[^']+'\])\s*,?\s*)+)\{([^}]*)\}/g)) {
    if (!selector.includes(`'${id}'`)) continue
    for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[name] = value.trim()
  }
  return out
}

const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

describe.each(Object.keys(PRESET_COLORS) as (keyof typeof PRESET_COLORS)[])('tema %s', (id) => {
  const preset = PRESET_COLORS[id]

  it('tem as cores do theme.css do desktop', () => {
    const tokens = cssTokens(id)
    for (const [name, value] of Object.entries(preset)) {
      const raw = tokens[kebab(name)]
      const expected = name.startsWith('bg') ? flatten(raw, tokens['bg-app']) : raw
      const [a, b] = [expected, value].map((c) => c.toLowerCase())
      // O arredondamento de um canal pode diferir em 1.
      expect({ name, ok: a === b || contrastRatio(a, b) < 1.02 }).toEqual({ name, ok: true })
    }
  })

  it('texto passa AA nos fundos em que aparece', () => {
    const texts: Exclude<ColorName, 'white'>[] = ['textStrong', 'textNormal', 'textSecondary', 'textMuted']
    for (const text of texts) {
      for (const bg of ['bgPrimary', 'bgSecondary', 'bgSurface'] as const) expect(contrastRatio(preset[text], preset[bg])).toBeGreaterThanOrEqual(4.5)
    }
  })
})

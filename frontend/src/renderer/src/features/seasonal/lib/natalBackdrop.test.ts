import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { composite, contrastRatio, parseColor, type Rgba } from '../../../shared/lib/contrast'
import { parseThemeCss, type ThemeToken } from '../../settings/lib/themes'

// O tema de Natal tem uma arte atrás dos painéis translúcidos. O texto precisa
// passar AA mesmo no pior pedaço possível da arte (branco ou preto puros) sob o
// véu que o themeNatal.css põe por cima dela.

const assets = join(__dirname, '../../../assets')
const tokens = parseThemeCss(readFileSync(join(assets, 'theme.css'), 'utf8')).natal ?? {}
const decor = readFileSync(join(assets, 'themeNatal.css'), 'utf8')
const veil = /--natal-veil:\s*([^;]+);/.exec(decor)?.[1].trim() ?? ''

const AA_TEXT = 4.5
const PANELS: ThemeToken[] = ['bg-tertiary', 'bg-secondary', 'bg-primary', 'bg-members']
const TEXT: ThemeToken[] = [
  'text-strong',
  'text-normal',
  'text-secondary',
  'text-muted',
  'text-faint',
  'interactive-normal'
]
const hex = (c: Rgba): string => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`

describe('tema Natal sobre a arte de fundo', () => {
  it('a arte fica atrás de um véu escuro', () => {
    const color = parseColor(veil)
    expect(color, `--natal-veil: ${veil}`).not.toBeNull()
    expect(color!.a).toBeGreaterThanOrEqual(0.5)
    expect(decor).toMatch(/--app-image:\s*linear-gradient\(var\(--natal-veil\), var\(--natal-veil\)\),\s*url\(/)
  })

  it.each(['#ffffff', '#000000'])('texto passa AA nos painéis com a arte em %s', (art) => {
    const behind = composite(parseColor(veil)!, parseColor(art)!)
    for (const panel of PANELS) {
      const surface = hex(composite(parseColor(tokens[panel])!, behind))
      for (const text of TEXT) {
        const ratio = contrastRatio(tokens[text], surface)
        expect(ratio, `--${text} em --${panel} sobre ${art}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(AA_TEXT)
      }
    }
  })

  it('os painéis deixam a arte aparecer (são translúcidos)', () => {
    for (const panel of PANELS) {
      expect(parseColor(tokens[panel])!.a, `--${panel}`).toBeLessThan(1)
    }
  })
})

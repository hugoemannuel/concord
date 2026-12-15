import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { composite, contrastRatio, parseColor, type Rgba } from '../../../shared/lib/contrast'
import { parseThemeCss, type ThemeToken } from '../../settings/lib/themes'

// O tema de Natal tem uma arte atrás dos painéis translúcidos. Ela é um arquivo
// fixo do app, então o contraste é medido contra o pedaço mais claro dela
// (assets/natal/fundo.json, que vale só para o arquivo com aquele sha256) sob o
// véu do themeNatal.css. A arte precisa aparecer, mas o texto passa AA sempre.

const assets = join(__dirname, '../../../assets')
const tokens = parseThemeCss(readFileSync(join(assets, 'theme.css'), 'utf8')).natal ?? {}
const decor = readFileSync(join(assets, 'themeNatal.css'), 'utf8')
const art = JSON.parse(readFileSync(join(assets, 'natal/fundo.json'), 'utf8')) as { sha256: string; peak: string }
const veil = parseColor(/--natal-veil:\s*([^;]+);/.exec(decor)?.[1].trim() ?? '')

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
const ACCENT_TEXT: ThemeToken[] = ['text-link', 'text-brand', 'text-positive', 'text-danger', 'text-warning']
const rgb = (c: Rgba): string => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`
const alpha = (token: ThemeToken): number => parseColor(tokens[token])!.a

/** O painel por cima do pedaço mais claro da arte (já sob o véu). */
function panelOverArt(panel: ThemeToken, artColor: string): string {
  return rgb(composite(parseColor(tokens[panel])!, composite(veil!, parseColor(artColor)!)))
}

describe('tema Natal sobre a arte de fundo', () => {
  it('a medida do pedaço mais claro é do arquivo que vai no app', () => {
    const hash = createHash('sha256').update(readFileSync(join(assets, 'natal/fundo.webp'))).digest('hex')
    expect(hash, 'a arte mudou: meça o pico de novo (ver fundo.json)').toBe(art.sha256)
    expect(parseColor(art.peak)).not.toBeNull()
  })

  it('a arte entra como imagem da janela, sob o véu', () => {
    expect(veil, '--natal-veil').not.toBeNull()
    expect(decor).toMatch(/--app-image:\s*linear-gradient\(var\(--natal-veil\), var\(--natal-veil\)\),\s*url\(/)
  })

  it.each([art.peak, '#000000'])('texto passa AA nos painéis com a arte em %s', (artColor) => {
    for (const panel of PANELS) {
      const surface = panelOverArt(panel, artColor)
      for (const text of TEXT) {
        const ratio = contrastRatio(tokens[text], surface)
        expect(ratio, `--${text} em --${panel} sobre ${artColor}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(AA_TEXT)
      }
    }
  })

  it('link, marca e avisos passam AA no chat e na barra lateral sobre a arte', () => {
    for (const panel of ['bg-primary', 'bg-secondary'] as ThemeToken[]) {
      const surface = panelOverArt(panel, art.peak)
      for (const text of ACCENT_TEXT) {
        const ratio = contrastRatio(tokens[text], surface)
        expect(ratio, `--${text} em --${panel}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(AA_TEXT)
      }
    }
  })

  it('a arte aparece de verdade: pelo menos 30% dela chega ao chat e 25% às laterais', () => {
    const through = (panel: ThemeToken): number => (1 - alpha(panel)) * (1 - veil!.a)
    expect(through('bg-primary')).toBeGreaterThanOrEqual(0.3)
    for (const panel of ['bg-tertiary', 'bg-secondary', 'bg-members'] as ThemeToken[]) {
      expect(through(panel), `--${panel}`).toBeGreaterThanOrEqual(0.25)
    }
  })
})

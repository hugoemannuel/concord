import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { composite, contrastRatio, parseColor } from '../lib/contrast'
import { NATAL_THEME } from './natalTheme'

const assets = join(__dirname, '../../../../frontend/src/renderer/src/assets')
const css = readFileSync(join(assets, 'theme.css'), 'utf8')
const decor = readFileSync(join(assets, 'themeNatal.css'), 'utf8')
const block = /\[data-theme='natal'\] \{([^}]*)\}/.exec(css)![1]
const token = (name: string): string => new RegExp(`--${name}:\\s*([^;]+);`).exec(block)![1].trim()
const opaque = (name: string): string => new RegExp(`--${name}:\\s*(#[0-9a-f]+);`).exec(decor)![1]
const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

const PANELS = ['bgTertiary', 'bgSecondary', 'bgPrimary', 'bgMembers']
const { colors, extras } = NATAL_THEME

describe('tema de Natal', () => {
  it('tem as cores do desktop, com os painéis opacos nas telas e folhas', () => {
    for (const [name, value] of Object.entries(colors)) {
      if (name === 'white' || name === 'bgInput') continue
      expect({ name, value }).toEqual({ name, value: PANELS.includes(name) ? opaque(kebab(name)) : token(kebab(name)) })
    }
    expect(extras!.chat.color).toBe(token('bg-primary'))
    expect(extras!.side.color).toBe(token('bg-secondary'))
    expect(extras!.art!.image!.veil).toBe(/--natal-veil:\s*([^;]+);/.exec(decor)![1])
  })

  it('o texto passa AA nos painéis sobre o pedaço mais claro da arte', () => {
    const { peak } = JSON.parse(readFileSync(join(assets, 'natal/fundo.json'), 'utf8')) as { peak: string }
    const veiled = composite(parseColor(extras!.art!.image!.veil)!, parseColor(peak)!)
    for (const panel of [extras!.chat, extras!.side]) {
      const { r, g, b } = composite(parseColor(panel.color)!, veiled)
      const surface = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
      for (const text of ['textStrong', 'textNormal', 'textSecondary', 'textMuted', 'textFaint', 'textLink', 'textBrand', 'textDanger']) {
        expect({ text, ok: contrastRatio(colors[text], surface) >= 4.5 }).toEqual({ text, ok: true })
      }
    }
  })
})

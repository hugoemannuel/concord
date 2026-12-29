import { describe, expect, it } from 'vitest'
import { parseThemeCss, THEME_TOKENS } from '../../settings/lib/themes'
import { PRESET_SEEDS } from './presetSeeds'
import { customThemesCss } from './themeCss'
import type { ThemeInput } from './themeInput'

/** Só os blocos principais: os @media e as Configurações opacas trocam valores em casos especiais. */
const mainBlocks = (css: string): string =>
  css.replace(/@media[^{]*\{[^{}]*\{[^{}]*\}\s*\}/g, '').replace(/\[data-theme='[^']+'\] \.settings-shell \{[^}]*\}/g, '')

describe('customThemesCss', () => {
  const css = customThemesCss([
    { key: 'custom-abc', input: PRESET_SEEDS['escuro'] },
    { key: 'custom-neo', input: { ...PRESET_SEEDS['escuro'], glow: '#dc2626', glass: 50 } },
    { key: 'custom-luz', input: PRESET_SEEDS['claro'] },
    {
      key: 'custom-deg',
      input: {
        ...PRESET_SEEDS['claro'],
        gradients: { accent: { type: 'linear', angle: 135, colors: ['#b91c1c'] } },
        radius: 0,
        density: 'compact',
        font: 'serif'
      }
    }
  ])
  const parsed = parseThemeCss(mainBlocks(css))

  it('um bloco por tema, com todos os tokens', () => {
    expect(Object.keys(parsed).sort()).toEqual(['custom-abc', 'custom-deg', 'custom-luz', 'custom-neo'])
    for (const token of THEME_TOKENS) expect(parsed['custom-abc'][token], token).toBeDefined()
  })

  it('diz se é claro ou escuro (color-scheme)', () => {
    expect(css).toMatch(/\[data-theme='custom-abc'\] \{ color-scheme: dark;/)
    expect(css).toMatch(/\[data-theme='custom-luz'\] \{ color-scheme: light;/)
  })

  it('com brilho: liga o fundo animado e pinta as bolhas', () => {
    expect(css).toContain("[data-theme='custom-neo'] .app-decor { display: block; }")
    expect(parsed['custom-neo']['hero-1']).toBe('#dc2626')
    expect(css).not.toContain("[data-theme='custom-abc'] .app-decor")
  })

  it('sem degradê nem vidro: preenchimentos vazios, sem desfoque', () => {
    expect(parsed['custom-abc']['fill-primary']).toBe('none')
    expect(parsed['custom-abc']['panel-backdrop']).toBe('none')
    expect(parsed['custom-abc']['app-image']).toBe('none')
  })

  it('degradê do destaque vira o preenchimento dos botões (e o hover)', () => {
    expect(parsed['custom-deg']['fill-brand']).toMatch(/^linear-gradient\(135deg, #[0-9a-f]{6}, #b91c1c\)$/)
    expect(parsed['custom-deg']['fill-brand-hover']).toMatch(/^linear-gradient\(135deg,/)
  })

  it('imagem: na posição escolhida ou no centro, e nunca texto de fora', () => {
    const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'
    const at = (imagePosition?: string): string =>
      parseThemeCss(mainBlocks(customThemesCss([{ key: 'custom-img', input: { ...PRESET_SEEDS['escuro'], image, imagePosition } }])))[
        'custom-img'
      ]['app-image-position']
    expect(at()).toBe('center')
    expect(at('bottom-right')).toBe('right bottom')
    expect(at('url(x)')).toBe('center')
  })

  it('vidro: janela pintada, desfoque e versão opaca para menos transparência', () => {
    expect(parsed['custom-neo']['panel-backdrop']).toBe('blur(10px)')
    expect(parsed['custom-neo']['app-image']).toMatch(/^linear-gradient\(/)
    expect(css).toContain("@media (prefers-reduced-transparency: reduce) { [data-theme='custom-neo'] {")
    // As Configurações cobrem o app: sempre opacas (o chat não aparece atrás do texto delas).
    expect(css).toMatch(/\[data-theme='custom-neo'\] \.settings-shell \{ [^}]*--bg-primary: #[0-9a-f]{6};/)
  })

  it('forma: cantos, densidade só com mouse e fonte', () => {
    expect(parsed['custom-deg']['radius-lg']).toBe('0rem')
    expect(parsed['custom-deg']['font-sans']).toMatch(/^Georgia/)
    expect(css).toContain("@media (pointer: fine) { [data-theme='custom-deg'] { --spacing: 0.225rem; } }")
  })

  it('imagem de fundo: véu por cima da imagem do servidor e desfoque', () => {
    const image = '/api/app-theme-images/0f8fad5b-d9cb-469f-a165-70867728950e'
    const out = customThemesCss(
      [{ key: 'custom-img', input: { ...PRESET_SEEDS['escuro'], image, imageDim: 50, imageBlur: 8 } }],
      'https://s.exemplo'
    )
    const img = parseThemeCss(mainBlocks(out))['custom-img']
    expect(img['app-image']).toBe(
      `linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), url("https://s.exemplo${image}")`
    )
    expect(img['app-image-filter']).toBe('blur(8px)')
  })

  // O Windows com "Efeitos de transparência" desligado pede menos transparência.
  it('menos transparência: a imagem de fundo continua, só sem o vidro fosco', () => {
    const image = '/api/server-profile-images/0f8fad5b-d9cb-469f-a165-70867728950e'
    const reduced = (input: Partial<ThemeInput>): string =>
      /@media \(prefers-reduced-transparency: reduce\) \{[^{]*\{([^}]*)\}/.exec(
        customThemesCss([{ key: 'custom-img', input: { ...PRESET_SEEDS['escuro'], glass: 50, ...input } }])
      )?.[1] ?? ''
    expect(reduced({ image }).trim()).toBe('--panel-backdrop: none;')
    // Sem imagem (ou com uma que não é do app), os painéis ficam opacos.
    expect(reduced({})).toMatch(/--bg-primary: #[0-9a-f]{6};.*--app-image: none;/)
    expect(reduced({ image: 'https://fora.exemplo/x.png' })).toContain('--app-image: none;')
  })

  it('com imagem, as Configurações continuam opacas', () => {
    const image = '/api/server-profile-images/0f8fad5b-d9cb-469f-a165-70867728950e'
    const out = customThemesCss([{ key: 'custom-img', input: { ...PRESET_SEEDS['escuro'], image } }])
    expect(out).toMatch(/\.settings-shell \{ [^}]*--bg-primary: #[0-9a-f]{6};[^}]*--app-image: none;/)
  })

  it('sem imagem: sem desfoque da janela', () => {
    expect(parsed['custom-neo']['app-image-filter']).toBe('none')
  })

  it('lista vazia, CSS vazio', () => {
    expect(customThemesCss([])).toBe('')
  })
})

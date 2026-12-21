import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { APP_ICON_IDS } from '../../../../../shared/appIcons'
import { APP_ICONS, appIconLimits } from '../lib/appIconCatalog'
import { AppIconGrid } from './AppIconPicker'

describe('AppIconGrid', () => {
  it('mostra o de hoje e as variações, com a escolha marcada e o que não muda', () => {
    const html = renderToStaticMarkup(<AppIconGrid icon="neon" platform="win32" onChoose={() => {}} />)
    expect(html.match(/type="radio"/g)).toHaveLength(APP_ICON_IDS.length)
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="neon"|<input[^>]*value="neon"[^>]*checked=""/)
    expect(html).toContain(appIconLimits('win32'))
  })
})

describe('catálogo', () => {
  it('tem um nome para cada id, na mesma ordem', () => {
    expect(APP_ICONS.map((i) => i.id)).toEqual([...APP_ICON_IDS])
    expect(new Set(APP_ICONS.map((i) => i.label)).size).toBe(APP_ICON_IDS.length)
    for (const icon of APP_ICONS) expect(icon.svg).toContain(icon.id)
  })

  it('diz o que não muda em cada sistema', () => {
    expect(appIconLimits('win32')).toContain('Menu Iniciar')
    expect(appIconLimits('linux')).toContain('GNOME')
    expect(appIconLimits(undefined)).toContain('aba')
    expect(appIconLimits('darwin')).toContain('Dock')
  })
})

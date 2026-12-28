import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { HELP_URL } from '../../../shared/lib/helpUrl'
import { SETTINGS_SECTIONS } from '../lib/settingsNav'
import SettingsNav from './SettingsNav'

describe('SettingsNav', () => {
  it('mostra o link da Central de Ajuda na seção inferior', () => {
    const html = renderToStaticMarkup(
      <SettingsNav
        user={null}
        name="Bia"
        query=""
        onQuery={() => {}}
        visible={SETTINGS_SECTIONS}
        currentId="account"
        onGo={() => {}}
        loggingOut={false}
        onLogout={() => {}}
      />
    )
    expect(html).toContain(`href="${HELP_URL}"`)
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('Central de Ajuda')
    expect(html).toMatch(/<a[^>]*class="[^"]*\bfocus-ring\b[^>]*>.*?Central de Ajuda<\/span><\/a>/)
  })
})

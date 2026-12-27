import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { OFFICIAL_PLUGINS } from '../../plugins/lib/officialPlugins'
import { useOfficialPluginStore } from '../../plugins/store/officialPluginStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { openMcpSetup } from '../lib/openMcpSetup'
import { MCP_ANNOUNCEMENT_ID, McpAnnouncementContent } from './McpAnnouncement'

vi.mock('../../seasonal/components/NatalAnnouncement', () => ({ default: () => null }))

beforeEach(() => {
  useOfficialPluginStore.setState({ openId: null })
  useSettingsStore.setState({ open: false, section: 'account' })
})

describe('anúncio da IA que cria servidores', () => {
  const html = renderToStaticMarkup(<McpAnnouncementContent titleId="t" onClose={() => {}} onSetup={() => {}} />)

  it('fala do que dá para pedir, sem termo técnico', () => {
    expect(html).toContain('Sua IA agora cria e configura seus servidores')
    expect(html).toContain('se conectar na Salinha')
    expect(html).toContain('Agora não')
    expect(html).toContain('Ver como conectar')
    expect(html).not.toMatch(/\b(MCP|API|OAuth|endpoint|token)\b/i)
  })

  it('é o último da lista e aparece também para conta nova', () => {
    const last = ANNOUNCEMENTS[ANNOUNCEMENTS.length - 1]
    expect(last.id).toBe(MCP_ANNOUNCEMENT_ID)
    expect(last.news).toBeUndefined()
  })
})

describe('Ver como conectar', () => {
  it('abre Configurações em Plugins, já com o passo a passo da IA aberto', () => {
    openMcpSetup()
    expect(useSettingsStore.getState()).toMatchObject({ open: true, section: 'plugins' })
    const { openId } = useOfficialPluginStore.getState()
    expect(OFFICIAL_PLUGINS.find((p) => p.id === openId)?.name).toBe('MCP da Salinha')
  })

  it('o cartão continua abrindo e fechando no clique', () => {
    const { toggle } = useOfficialPluginStore.getState()
    toggle('mcp')
    expect(useOfficialPluginStore.getState().openId).toBe('mcp')
    toggle('mcp')
    expect(useOfficialPluginStore.getState().openId).toBeNull()
  })
})

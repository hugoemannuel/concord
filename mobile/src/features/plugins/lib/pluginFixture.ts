// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/pluginFixture.ts): mantenha os dois iguais.
import type { ServerPlugin } from '../api/plugins'

/** Ficha completa para os testes; passe só o que importa para cada um. */
export function testPlugin(over: Partial<ServerPlugin> = {}): ServerPlugin {
  return {
    id: 'a',
    name: 'Placar',
    description: 'd',
    panel_url: 'https://placar.test/painel',
    icon: 'quebra-cabeca',
    author_id: 'u-mugis',
    author_username: 'mugis',
    status: 'approved',
    source: 'url',
    version: 0,
    live_version: 0,
    review_version: null,
    review_note: null,
    permissions: [],
    link_enabled: false,
    enabled: true,
    granted: [],
    ...over
  }
}

/** A mesma ficha com a página guardada na Salinha, ainda sem aprovação. */
export function testHosted(over: Partial<ServerPlugin> = {}): ServerPlugin {
  return testPlugin({
    source: 'hosted',
    status: 'draft',
    version: 1,
    live_version: 1,
    panel_url: '/api/plugin-pages/a?v=1',
    ...over
  })
}

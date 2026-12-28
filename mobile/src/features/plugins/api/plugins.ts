// Porte do desktop (frontend/src/renderer/src/features/plugins/api/plugins.ts), só a ficha e a leitura dela.
import { isPluginPermission, type PluginPermission } from '../lib/permissions'

export type PluginStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'removed'
/** url: página no endereço do autor; hosted: página guardada na Salinha. */
export type PluginSource = 'url' | 'hosted'
export type PluginIconName = 'quebra-cabeca' | 'enquete' | 'relogio' | 'dado' | 'estrela' | 'jogo' | 'bola' | 'musica' | 'calendario' | 'grafico'

export interface Plugin {
  id: string
  name: string
  description: string
  panel_url: string
  icon: PluginIconName
  author_id: string
  author_username: string
  status: PluginStatus
  source: PluginSource
  /** A última versão que o autor publicou. */
  version: number
  /** A versão que os servidores usam. */
  live_version: number
  /** A versão que espera o time (só o autor e o time recebem). */
  review_version: number | null
  /** O recado do time (só o autor e o time recebem). */
  review_note: string | null
  permissions: PluginPermission[]
  link_enabled: boolean
}

/** Só as permissões que este app conhece (e sabe explicar). */
export const knownPermissions = (list: string[] | undefined): PluginPermission[] => (list ?? []).filter(isPluginPermission)

/** Completa a ficha de um servidor antigo (servidor próprio sem os plugins hospedados). */
export function readPlugin(raw: Partial<Plugin>): Plugin {
  return {
    source: 'url',
    version: 0,
    live_version: 0,
    review_version: null,
    review_note: null,
    link_enabled: false,
    ...raw,
    permissions: knownPermissions(raw.permissions)
  } as Plugin
}

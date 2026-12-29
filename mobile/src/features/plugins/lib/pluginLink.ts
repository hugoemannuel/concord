// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginLink.ts). Quem lê o link é links/lib/screenLink.
import { INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const ID = new RegExp(`^${UUID}$`, 'i')

export const parsePluginId = (raw: string | undefined): string | null => (raw && ID.test(raw) ? raw.toLowerCase() : null)

export const pluginPath = (pluginId: string): `/plugins/${string}` => `/plugins/${pluginId}`

/** O link para mandar a alguém. */
export const pluginLink = (pluginId: string, origin: string = INVITE_WEB_ORIGIN): string => origin + pluginPath(pluginId)

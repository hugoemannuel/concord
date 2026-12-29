// Cópia adaptada do desktop (frontend/src/renderer/src/features/botRules/hooks/useBotPlace.ts): mantenha os dois iguais.
import { installBot, listInstalledBots, updateBot, type Bot } from '../../bots/api/bots'
import { useLoad } from '../../bots/hooks/useLoad'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import { useBotInstallsStore } from '../../bots/store/botInstallsStore'
import { listChannels } from '../../servers/api/channels'
import { reorderRoles } from '../../servers/api/roles'
import { getServerDetail } from '../../servers/api/members'
import type { Role } from '../../servers/lib/permissions'
import type { BotRule } from '../api/rules'
import { fixNeed } from '../lib/fixNeed'
import type { BotAccess, NeedId } from '../lib/needs'
import { placesOf, type Places } from '../lib/places'

export interface BotPlace {
  places: Places | null
  access: BotAccess
  /** O bot está no servidor escolhido. */
  installed: boolean
  /** Resolve o que falta para as regras funcionarem. O erro sai para quem chamou. */
  fix: (need: NeedId, rules: BotRule[]) => Promise<void>
}

async function load(serverId: string, botId: string): Promise<{ places: Places; has: BotAccess['has'] }> {
  const [server, channels, installed] = await Promise.all([
    getServerDetail(serverId),
    listChannels(serverId),
    listInstalledBots(serverId)
  ])
  const item = installed.find((i) => i.bot.id === botId)
  return {
    places: placesOf(server.server, channels, (server.roles ?? []) as Role[], botId),
    has: item ? { reads: item.reads_messages, permissions: item.permissions } : null
  }
}

/** O servidor escolhido no começo rápido: os canais, os cargos e o que o bot pode lá. */
export function useBotPlace(bot: Bot, serverId: string | null): BotPlace {
  // Instalou agora: os cargos e as permissões mudaram.
  const version = useBotInstallsStore((s) => s.version)
  const id = serverId ?? ''
  const { data, reload } = useLoad(serverId && `${id}:${version}`, () => load(id, bot.id))
  const { places, has } = data ?? { places: null, has: null }
  const access = { asks: { reads: bot.reads_messages, permissions: bot.default_permissions }, has }
  const fix: BotPlace['fix'] = async (need, rules) => {
    await fixNeed(need, rules, { access, places }, {
      update: async (patch) => useMyBotsStore.getState().replace(await updateBot(bot.id, patch)),
      install: (input) => installBot(id, bot.id, input),
      reorder: (roleIds) => reorderRoles(id, roleIds)
    })
    reload()
  }
  return { places, access, installed: has !== null, fix }
}

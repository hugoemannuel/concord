import { installBot, listInstalledBots, updateBot, type Bot } from '../../bots/api/bots'
import { useLoad } from '../../bots/hooks/useLoad'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import { useAddBotStore } from '../../bots/store/addBotStore'
import { listChannels } from '../../servers/api/channels'
import { reorderRoles } from '../../servers/api/roles'
import { getServer } from '../../servers/api/servers'
import type { BotRule } from '../api/rules'
import { neededPermissions, raisedOrder, type BotAccess, type NeedId } from '../lib/needs'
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
    getServer(serverId),
    listChannels(serverId),
    listInstalledBots(serverId)
  ])
  const item = installed.find((i) => i.bot.id === botId)
  return {
    places: placesOf(server.server, channels, server.roles ?? [], botId),
    has: item ? { reads: item.reads_messages, permissions: item.permissions } : null
  }
}

/** O servidor escolhido no começo rápido: os canais, os cargos e o que o bot pode lá. */
export function useBotPlace(bot: Bot, serverId: string | null): BotPlace {
  // Instalou agora: os cargos e as permissões mudaram.
  const version = useAddBotStore((s) => s.version)
  const { data, reload } = useLoad(serverId && `${serverId}:${version}`, () => load(serverId ?? '', bot.id))
  const has = data?.has ?? null
  const places = data?.places ?? null

  const grant = async (reads: boolean, permissions: number): Promise<void> => {
    const asks = (bot.default_permissions | permissions) >>> 0
    if ((reads && !bot.reads_messages) || asks !== bot.default_permissions) {
      useMyBotsStore
        .getState()
        .replace(await updateBot(bot.id, { reads_messages: reads || bot.reads_messages, default_permissions: asks }))
    }
    if (serverId && has) {
      await installBot(serverId, bot.id, {
        permissions: (has.permissions | permissions) >>> 0,
        reads_messages: reads || has.reads
      })
    }
  }

  const fix: BotPlace['fix'] = async (need, rules) => {
    if (need === 'reads') await grant(true, 0)
    if (need === 'permissions') await grant(false, neededPermissions(rules))
    if (need === 'order' && places) await reorderRoles(places.serverId, raisedOrder(rules, places))
    reload()
  }

  return {
    places,
    access: { asks: { reads: bot.reads_messages, permissions: bot.default_permissions }, has },
    installed: has !== null,
    fix
  }
}

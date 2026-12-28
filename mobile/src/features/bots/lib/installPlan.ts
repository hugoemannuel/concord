// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/installPlan.ts).
import type { InstallInput, InstallTarget, PublicBot } from '../api/bots'
import { Perm, add, has, intersect, remove } from '../../servers/lib/permissions'
import { DEFAULT_BOT_PERMISSIONS, grantable, missingFrom, permissionLines, type PermissionLine } from './botPermissions'

export interface InstallPlan {
  /** O que vai no pedido. */
  input: InstallInput
  /** O que dá para dar (com o que a pessoa tirou incluído, para poder voltar). */
  offered: PermissionLine[]
  /** O que o bot pede e a pessoa não tem para dar. */
  missing: PermissionLine[]
}

/** Com Administrador ligado, só ele; desligado, ele e o que sobra. */
function offeredLines(offered: number, chosen: number): PermissionLine[] {
  const admin = permissionLines(intersect(offered, Perm.ADMINISTRATOR))
  return has(chosen, Perm.ADMINISTRATOR) ? admin : [...admin, ...permissionLines(remove(offered, Perm.ADMINISTRATOR))]
}

/** `off`: as permissões que a pessoa tirou. `reads`: deixou ler as mensagens. */
export function installPlan(bot: PublicBot, target: InstallTarget | null, off: number, reads: boolean): InstallPlan {
  const mine = target?.permissions ?? 0
  const asked = bot.default_permissions
  // Administrador já inclui o básico: sem ele, o bot ainda consegue conversar.
  const isAdmin = has(asked, Perm.ADMINISTRATOR)
  const offered = grantable(mine, isAdmin ? add(asked, DEFAULT_BOT_PERMISSIONS) : asked)
  const permissions = remove(offered, off)
  return {
    input: { permissions, reads_messages: bot.reads_messages && reads },
    offered: offeredLines(offered, permissions),
    missing: missingFrom(mine, asked)
  }
}

/** Já marca o servidor de onde a pessoa veio ou, se só sobra um, ele. */
export function firstTarget(targets: InstallTarget[], wanted: string | null): string | null {
  // Veio de um servidor em que ele já está: não marca outro no lugar.
  if (targets.some((t) => t.id === wanted && t.installed)) return null
  const free = targets.filter((t) => !t.installed)
  if (free.some((t) => t.id === wanted)) return wanted
  return free.length === 1 ? free[0].id : null
}

/** O servidor do começo rápido: o escolhido ou o primeiro em que o bot já está. */
export function chosenTarget(targets: InstallTarget[] | null, picked: string | null): InstallTarget | null {
  if (!targets) return null
  return targets.find((t) => t.id === picked) ?? targets.find((t) => t.installed) ?? targets[0] ?? null
}

/** Público, qualquer um adiciona; privado, só o dono. */
export const canAdd = (bot: PublicBot, meId: string | undefined): boolean =>
  bot.visibility === 'public' || (Boolean(meId) && bot.owner?.id === meId)

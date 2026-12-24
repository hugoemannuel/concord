import type { InstallInput, InstallTarget, PublicBot } from '../api/bots'
import { grantable, missingFrom, permissionLines, type PermissionLine } from './botPermissions'

export interface InstallPlan {
  /** O que vai no pedido. */
  input: InstallInput
  /** O que dá para dar (com o que a pessoa tirou incluído, para poder voltar). */
  offered: PermissionLine[]
  /** O que o bot pede e a pessoa não tem para dar. */
  missing: PermissionLine[]
}

/** `off`: as permissões que a pessoa tirou. `reads`: deixou ler as mensagens. */
export function installPlan(bot: PublicBot, target: InstallTarget | null, off: number, reads: boolean): InstallPlan {
  const mine = target?.permissions ?? 0
  const offered = grantable(mine, bot.default_permissions)
  return {
    input: { permissions: (offered & ~off) >>> 0, reads_messages: bot.reads_messages && reads },
    offered: permissionLines(offered),
    missing: missingFrom(mine, bot.default_permissions)
  }
}

/** Já marca o servidor de onde a pessoa veio ou, se só sobra um, ele. */
export function firstTarget(targets: InstallTarget[], wanted: string | null): string | null {
  const free = targets.filter((t) => !t.installed)
  if (free.some((t) => t.id === wanted)) return wanted
  return free.length === 1 ? free[0].id : null
}

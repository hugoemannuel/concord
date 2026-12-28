// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/fixNeed.ts): mantenha os dois iguais.
import type { BotPatch, InstallInput } from '../../bots/api/bots'
import { add } from '../../servers/lib/permissions'
import type { BotRule } from '../api/rules'
import { neededPermissions, raisedOrder, type BotAccess, type NeedId } from './needs'
import type { Places } from './places'

/** Os pedidos que resolvem o que falta (nos testes, de mentira). */
export interface FixApi {
  /** O que o bot pede a quem o instala. */
  update: (patch: BotPatch) => Promise<unknown>
  /** O que ele pode no servidor escolhido. */
  install: (input: InstallInput) => Promise<unknown>
  reorder: (roleIds: string[]) => Promise<unknown>
}

const union = (a: number, b: number): number => add(a, b)

/** Dá ao bot a leitura e as permissões: no que ele pede e, se já está lá, no servidor. */
async function grant(api: FixApi, { asks, has }: BotAccess, reads: boolean, permissions: number): Promise<void> {
  const next = { reads: asks.reads || reads, permissions: union(asks.permissions, permissions) }
  if (next.reads !== asks.reads || next.permissions !== asks.permissions) {
    await api.update({ reads_messages: next.reads, default_permissions: next.permissions })
  }
  if (has) {
    await api.install({ permissions: union(has.permissions, permissions), reads_messages: has.reads || reads })
  }
}

export function fixNeed(
  need: NeedId,
  rules: BotRule[],
  { access, places }: { access: BotAccess; places: Places | null },
  api: FixApi
): Promise<unknown> {
  if (need === 'reads') return grant(api, access, true, 0)
  if (need === 'permissions') return grant(api, access, false, neededPermissions(rules))
  return places ? api.reorder(raisedOrder(rules, places)) : Promise.resolve()
}

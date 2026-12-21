// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/rulesGate.ts): mantenha os dois iguais.
import { Perm } from './permissions'

/** O que sobra para quem ainda não aceitou as regras do servidor (igual ao backend: permission/rules_gate.go). */
export const GATED_PERMS: number = Perm.VIEW_CHANNEL | Perm.READ_MESSAGE_HISTORY

/**
 * Aplica a trava das regras: `base` são as permissões da pessoa no servidor e
 * `perms`, o que se quer limitar (as do servidor ou as de um canal). O dono e quem
 * tem ADMINISTRATOR não ficam presos.
 */
export function gateRules(base: number, perms: number, rulesPending: boolean): number {
  if (!rulesPending || base & Perm.ADMINISTRATOR) return perms
  return (perms & GATED_PERMS) >>> 0
}

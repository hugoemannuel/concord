// O que o login conta a quem está suspenso ou banido (backend: moderacao.Punishment,
// ADR 0132). Só chega depois da senha certa.

export interface ServerOutcome {
  server_id: string
  name: string
  action: 'manter' | 'passar' | 'apagar'
  new_owner?: string
  failed?: boolean
}

export interface Punishment {
  kind: 'suspensao' | 'banimento'
  reason: string
  ends_at: string | null
  servers: ServerOutcome[]
}

export interface PunishmentText {
  title: string
  body: string
  reason: string
  servers: string[]
}

/** O corpo do 403 do login; null se não veio punição (suspensa pelo painel). */
export function punishmentFrom(err: unknown): Punishment | null {
  const body = (err as { body?: { punishment?: Punishment } } | null)?.body
  return body?.punishment?.reason ? body.punishment : null
}

/** O que aconteceu com um servidor de quem foi banido. */
export function serverOutcomeText(o: ServerOutcome): string {
  if (o.failed || o.action === 'manter') return `${o.name}: mantido`
  return o.action === 'passar' ? `${o.name}: passou para ${o.new_owner ?? 'outra pessoa'}` : `${o.name}: apagado`
}

function untilText(endsAt: string | null): string {
  if (!endsAt) return 'Ela fica suspensa até o time liberar.'
  const when = new Date(endsAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  return `Você volta a entrar em ${when}.`
}

export function punishmentText(p: Punishment): PunishmentText {
  const banned = p.kind === 'banimento'
  return {
    title: banned ? 'Sua conta foi banida' : 'Sua conta está suspensa',
    body: banned ? 'Você não pode mais usar a Salinha com esta conta.' : untilText(p.ends_at),
    reason: p.reason,
    servers: p.servers.map(serverOutcomeText)
  }
}

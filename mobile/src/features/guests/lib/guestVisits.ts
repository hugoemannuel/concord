// As visitas de quem tem conta: cada acesso de visitante ativo vira um item no
// trilho de servidores e abre em /visitas/<servidor> (só a call do convite).
// Um acesso por servidor (o do convite mais novo vale). Puro.

/** O mínimo de um acesso que as funções daqui usam. */
interface VisitLike {
  server_id: string
  expires_at: string
}

export const visitPath = (serverId: string): string => `/visitas/${serverId}`

/** Novo acesso ou o mesmo com o canal trocado (mover): substitui o do servidor. */
export function upsertVisit<T extends VisitLike>(list: T[], pass: T): T[] {
  const at = list.findIndex((v) => v.server_id === pass.server_id)
  if (at < 0) return [...list, pass]
  return list.map((v, i) => (i === at ? pass : v))
}

export function removeVisit<T extends VisitLike>(list: T[], serverId: string): T[] {
  return list.filter((v) => v.server_id !== serverId)
}

/** As que ainda valem (o servidor encerra as vencidas a cada 30 s). */
export function liveVisits<T extends VisitLike>(list: T[], now: number): T[] {
  return list.filter((v) => Date.parse(v.expires_at) > now)
}

export function visitOf<T extends VisitLike>(
  list: T[],
  serverId: string | undefined,
  now: number
): T | null {
  if (!serverId) return null
  return liveVisits(list, now).find((v) => v.server_id === serverId) ?? null
}

/**
 * As visitas que o trilho mostra: sem as de servidor de que já sou membro (quem
 * virou membro tem o ícone normal do servidor, não dois).
 */
export function visitsOutsideServers<T extends VisitLike>(list: T[], memberOf: string[]): T[] {
  const member = new Set(memberOf)
  return list.filter((v) => !member.has(v.server_id))
}

/** visit: a tela da visita · wait: ainda lendo · server: já sou membro, abre o servidor · home: não há visita. */
export type VisitPageTarget = 'visit' | 'wait' | 'server' | 'home'

export interface VisitPageInput {
  /** Sou membro do servidor (está na lista) ou acabei de virar. */
  member: boolean
  hasVisit: boolean
  /** Já leu as visitas do servidor. */
  loaded: boolean
}

/**
 * O que /visitas/<servidor> faz: quem é membro (ou acabou de virar) vai para o
 * servidor; visitante abre a visita; sem visita, espera a lista ou volta ao Início.
 */
export function visitPageTarget({ member, hasVisit, loaded }: VisitPageInput): VisitPageTarget {
  if (member) return 'server'
  if (hasVisit) return 'visit'
  return loaded ? 'home' : 'wait'
}

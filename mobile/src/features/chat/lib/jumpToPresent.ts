import type { Message } from '../api/messages'

/**
 * Botão "voltar às mensagens recentes", porte do desktop (features/chat/lib/jumpToPresent). Aqui a lista é invertida:
 * a posição da rolagem já é a distância até a mensagem mais nova.
 */

/** Até esta distância a pessoa está no fim: mensagem nova desce junto com a lista. */
export const AT_END_PX = 48
const MIN_THRESHOLD_PX = 300
const MAX_THRESHOLD_PX = 600
/** Acima desta distância (em telas), voltar ao fim salta direto, sem animar. */
const SMOOTH_PRESENT_SCREENS = 3
const MAX_BADGE = 99

export interface JumpState {
  /** Rolou mais ou menos uma tela para cima: o botão aparece mesmo sem novas. */
  far: boolean
  /** created_at da mais nova quando a pessoa saiu do fim (null: está nele). O que vier depois conta como novo. */
  leftAt: string | null
}

export const JUMP_INITIAL: JumpState = { far: false, leftAt: null }

/** Onde a lista estava: distância do fim e altura de tudo o que há nela (0: ainda não se sabe). */
export interface ScrollSpot {
  offset: number
  content: number
}

/**
 * A pessoa continua acompanhando o fim? Só ela sai dele, rolando para cima ou pulando para uma mensagem. Mensagem que
 * chega também afasta a lista do fim (o conteúdo cresce), e a rolagem de volta passa por posições longe dele.
 */
export function followsEnd(following: boolean, from: ScrollSpot, to: ScrollSpot): boolean {
  if (to.offset <= AT_END_PX) return true
  const grew = from.content > 0 && to.content > from.content
  return following && (grew || to.offset <= from.offset)
}

const threshold = (height: number): number => Math.min(MAX_THRESHOLD_PX, Math.max(MIN_THRESHOLD_PX, height))

/** Estado depois de rolar; o mesmo objeto se nada mudou (a tela não redesenha a cada pixel). */
export function advanceJump(prev: JumpState, offset: number, height: number, latestCreatedAt: string | null): JumpState {
  const far = offset > threshold(height)
  const leftAt = offset <= AT_END_PX ? null : (prev.leftAt ?? latestCreatedAt)
  return far === prev.far && leftAt === prev.leftAt ? prev : { far, leftAt }
}

/** Mensagens de outras pessoas depois que saí do fim. A lista vem da mais nova para a mais antiga. */
export function countNewSince(messages: Pick<Message, 'created_at' | 'author_id'>[], leftAt: string | null, meId: string | undefined): number {
  if (leftAt === null) return 0
  const firstOld = messages.findIndex((m) => m.created_at <= leftAt)
  const newer = firstOld < 0 ? messages : messages.slice(0, firstOld)
  return newer.filter((m) => m.author_id !== meId).length
}

/** Voltar ao fim anima quando está perto; longe, vai direto (animar milhares de pixels trava e mostra espaço em branco). */
export const animatesToEnd = (offset: number, height: number): boolean => offset <= height * SMOOTH_PRESENT_SCREENS

/** Selo do botão: vazio sem novas, o número, ou 99+. */
export function newCountText(count: number): string {
  if (count <= 0) return ''
  return count > MAX_BADGE ? `${MAX_BADGE}+` : String(count)
}

/** Nome do botão para o leitor de tela. */
export function jumpLabel(count: number): string {
  const base = 'Voltar às mensagens recentes'
  if (count <= 0) return base
  if (count > MAX_BADGE) return `${base}, mais de ${MAX_BADGE} novas`
  return `${base}, ${count} ${count === 1 ? 'nova' : 'novas'}`
}

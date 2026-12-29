// Cópia do desktop (frontend/src/renderer/src/features/palpites/lib/resumo.ts): mantenha os dois iguais.
/**
 * Textos do painel do palpite com os números do excesso (excedente.ts):
 * sempre líquidos, sobre o que a pessoa pôs; nunca um "você recebe" bruto.
 * Puro.
 */
import type { Palpite, PalpiteExcess, PalpiteOption } from '../api/palpites'
import type { Outlook } from './excedente'
import { formatPoints, optionLabel, statusText } from './palpites'

/** 1 → "1 ponto"; 400 → "400 pontos". */
const points = (n: number): string => `${formatPoints(n)} ${n === 1 ? 'ponto' : 'pontos'}`

export const EXCESS_TITLE = 'O palpite está desbalanceado'

export const OTHER_EMPTY = 'Ainda não tem ninguém do outro lado. Sem isso, seus pontos só voltam.'

export const MY_SIDE = 'Seu lado'

export interface SummaryLines {
  put: string
  win: string
  lose: string
}

/** "Você pôs 500 em Ganha", "Se der Ganha: +100 pontos", "Se não der: −100 pontos". */
export function summaryLines(p: Palpite, option: PalpiteOption, o: Outlook): SummaryLines {
  const label = optionLabel(p, option)
  return {
    put: `Você pôs ${formatPoints(o.staked)} em ${label}`,
    win: `Se der ${label}: +${points(o.gain)}`,
    lose: `Se não der: −${points(o.loss)}`
  }
}

export interface ExcessChoice {
  value: PalpiteExcess
  title: string
  text: string
}

/**
 * As duas escolhas, cada uma com a consequência em números. Aceitar vem
 * primeiro: é o que vale se a pessoa não escolher.
 */
export function excessChoices(withdraw: Outlook, keep: Outlook): ExcessChoice[] {
  return [
    {
      value: 'keep',
      title: 'Aceitar o palpite desbalanceado',
      text: `Você arrisca ${formatPoints(keep.staked)} para ganhar ${formatPoints(keep.gain)}.`
    },
    {
      value: 'withdraw',
      title: 'Retirar o excedente',
      text: `Voltam ${points(withdraw.returned)} para você e ficam ${formatPoints(withdraw.kept)} no palpite.`
    }
  ]
}

/** "Pondo mais 50: se der Ganha, você ganha +120 pontos." */
export function previewText(
  p: Palpite,
  option: PalpiteOption,
  extra: number,
  gain: number
): string {
  return `Pondo mais ${formatPoints(extra)}: se der ${optionLabel(p, option)}, você ganha +${points(gain)}.`
}

/** Depois da trava, se voltou algo: "Voltaram 400 pontos para você. Ficaram 100 no palpite." */
export function returnedText(o: Outlook): string | null {
  if (o.returned <= 0) return null
  return `Voltaram ${points(o.returned)} para você. Ficaram ${formatPoints(o.kept)} no palpite.`
}

/** Aberto, quando o total de um lado muda se fechar agora. */
export function projectedNote(total: number, projected: number): string | null {
  return projected === total ? null : `Se fechar agora: ${formatPoints(projected)} pts`
}

/**
 * O aviso do estado (aria-live): o de sempre e, travado, o que voltou para a
 * pessoa. Aberto não tem (a contagem fica à parte).
 */
export function announcement(p: Palpite, o: Outlook | null): string | null {
  const status = statusText(p)
  const back = p.status === 'locked' && o ? returnedText(o) : null
  return back && status ? `${status} ${back}` : status
}

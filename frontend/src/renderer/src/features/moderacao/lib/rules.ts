import type { ReportItem } from '../../reports/api/reports'
import type { ProfileItem, RuleId } from '../api/moderacao'

export const MAX_TEXT = 500
export const MAX_REASON = 200

interface Rule {
  label: string
  /** A mensagem pronta para denúncia de perfil e de mensagem; '' = o time escreve. */
  profile: string
  message: string
}

export const RULES: Record<RuleId, Rule> = {
  violencia: {
    label: 'Apologia à violência ou a assassinos',
    profile:
      'Seu perfil tem elementos que fazem alusão a assassinos, e isso não é permitido na Salinha. Ajuste os itens marcados ou explique o contexto dentro do prazo.',
    message:
      'Sua mensagem faz alusão a assassinos ou a violência, e isso não é permitido na Salinha. Explique o contexto dentro do prazo.'
  },
  odio: {
    label: 'Discurso de ódio',
    profile:
      'Seu perfil tem conteúdo que ataca ou diminui um grupo de pessoas, e isso não é permitido na Salinha. Ajuste os itens marcados ou explique o contexto dentro do prazo.',
    message:
      'Sua mensagem ataca ou diminui um grupo de pessoas, e isso não é permitido na Salinha. Explique o contexto dentro do prazo.'
  },
  explicito: {
    label: 'Imagem explícita ou gore',
    profile:
      'Seu perfil tem uma imagem explícita ou violenta demais para a Salinha. Troque os itens marcados ou explique o contexto dentro do prazo.',
    message:
      'Sua mensagem tem uma imagem explícita ou violenta demais para a Salinha. Explique o contexto dentro do prazo.'
  },
  outro: { label: 'Outro motivo', profile: '', message: '' }
}

export const RULE_IDS = Object.keys(RULES) as RuleId[]

export type ReportKind = 'profile' | 'message'

export const readyText = (rule: RuleId, kind: ReportKind): string => RULES[rule][kind]

/** Trocar o motivo troca a mensagem, mas nunca apaga o que o time escreveu. */
export function textAfterRule(text: string, from: RuleId, to: RuleId, kind: ReportKind): string {
  const untouched = text.trim() === '' || text === readyText(from, kind)
  return untouched ? readyText(to, kind) : text
}

export const ITEMS: Record<ProfileItem, string> = {
  avatar: 'Avatar',
  banner: 'Banner',
  nota: 'Nota',
  digitando: 'Frase do “digitando”',
  bio: 'Bio'
}

export const ITEM_IDS = Object.keys(ITEMS) as ProfileItem[]

export const itemNames = (items: readonly string[]): string =>
  items.map((i) => (ITEMS[i as ProfileItem] ?? i).toLowerCase()).join(', ')

/** Os itens que a pessoa tinha na hora da denúncia já vêm marcados. */
export function reportedItems(report: ReportItem): ProfileItem[] {
  const p = report.evidence_snapshot.profile
  if (!p) return []
  const sp = p.server_profile
  const filled: Record<ProfileItem, unknown> = {
    avatar: sp?.avatar_url || p.avatar_url,
    banner: sp?.banner_url || p.banner_url,
    nota: sp?.status_text || p.status_text,
    digitando: p.typing_text,
    bio: sp?.bio || p.bio
  }
  return ITEM_IDS.filter((id) => Boolean(filled[id]))
}

export const DEADLINES = [
  { value: 1, label: '24 horas' },
  { value: 3, label: '3 dias' },
  { value: 7, label: '7 dias' }
]

/** 0 = até o time liberar. */
export const DURATIONS = [
  { value: 1, label: '1 dia' },
  { value: 7, label: '7 dias' },
  { value: 30, label: '30 dias' },
  { value: 0, label: 'Até o time liberar' }
]

export const DEFAULT_REASON = 'Conteúdo com alusão a assassinos ou violência, contra as regras de conduta.'

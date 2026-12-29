// Cópia do desktop (frontend/src/renderer/src/features/levels/lib/voiceXpExplain.ts): mantenha os dois iguais.
// O que o cartão "Como funciona o seu XP" diz agora: quanto falta, o que está
// aumentando o ganho e, se pausou, por quê. Puro; os números das regras vêm de
// voiceXpRules.
import type { LevelProgress } from '../api/levels'
import { multiplierLabel } from '../../xpEvents/lib/xpEvents'
import { formatVoiceTime, minutesToNext, XP_PER_MINUTE } from './levels'
import {
  GROUP_BONUSES,
  groupBonusPeople,
  multiplierPercent,
  nextGroupBonus,
  SILENCE_LIMIT_MINUTES,
  xpToNextLevel
} from './voiceXpRules'
import type { XpPauseReason } from './xpPause'

export const VOICE_XP_HOW = `${XP_PER_MINUTE} XP a cada minuto completo de call, com o microfone aberto e outra pessoa ouvindo.`

export const CHAT_XP_HOW =
  'No chat: 5 XP por mensagem ao conversar com outra pessoa (em servidores, DMs ou grupos), com intervalo de 30 segundos e limite de 300 XP base por dia.'

export const VOICE_XP_STOPS: readonly string[] = [
  'Ficar mutado ou ensurdecido',
  'Não ter mais ninguém ouvindo',
  `Ficar ${SILENCE_LIMIT_MINUTES} minutos sem falar`
]

/** Mutar ou sair antes de o minuto fechar perde os segundos juntados (level/service.go). */
export const VOICE_XP_PARTIAL_MINUTE =
  'Se parar ou sair antes de o minuto fechar, esse minuto não conta.'

export const VOICE_XP_GROUP_NOTE =
  'Só entra na conta quem está ganhando XP. Eventos de XP multiplicam por cima.'

/** Conta real do ouvinte ou interlocutor: badge/real_accounts.go, contaRealSQL. */
export const VOICE_XP_LISTENER_NOTE =
  'Para o seu XP contar, quem está na call ou na conversa precisa ter o e-mail confirmado. Bots e visitantes não valem.'

export interface VoiceXpInput {
  me: LevelProgress
  /** null = ganhando XP. */
  pauseReason: XpPauseReason | null
  /** Bônus da call (null = sem bônus); `eligible`: quantas pessoas ganham XP (0 = não sei). */
  group: { percent: number; eligible: number } | null
  /** Evento de XP valendo agora, com o tempo até o fim. */
  event: { name: string; percent: number; remaining: string } | null
  /** Pontos percentuais do badge de Natal (só no dia 25/12; 0 = sem bônus). */
  christmas: number
}

export interface VoiceXpView {
  status: { paused: boolean; text: string; hint?: string }
  remaining: string
  voiceTime: string
  bonuses: { label: string; value: string }[]
  /** Tudo junto, quando há mais de um bônus. */
  total: string | null
  /** Com quantas pessoas o bônus da call começa ou sobe (null = já é o máximo). */
  nextBonus: string | null
  groupTable: { people: string; value: string; current: boolean }[]
  levelCost: string
}

const PAUSE_HELP: Record<XpPauseReason, { text: string; hint: string }> = {
  muted: {
    text: 'XP pausado: você está mutado ou ensurdecido',
    hint: 'Abra o microfone e volte a ouvir para ganhar de novo.'
  },
  no_listeners: {
    text: 'XP pausado: falta alguém ouvindo',
    hint: 'É preciso outra pessoa na call, sem estar ensurdecida e com o e-mail confirmado.'
  },
  afk: {
    text: `XP pausado: ${SILENCE_LIMIT_MINUTES} minutos sem falar`,
    hint: 'É só falar para voltar a ganhar.'
  },
  calling: {
    text: 'XP pausado: a call ainda não começou',
    hint: 'Você começa a ganhar quando ela conectar.'
  }
}

/** "1.420", "12,5". */
const number = (value: number): string =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

function missing(me: LevelProgress): string {
  const xp = Math.max(0, me.xp_for_next - me.xp_into_level)
  return `${xp === 1 ? 'Falta' : 'Faltam'} ${number(xp)} XP para o nível ${me.level + 1}`
}

function activeBonuses({ group, event, christmas }: VoiceXpInput): VoiceXpView['bonuses'] {
  const bonuses: VoiceXpView['bonuses'] = []
  if (group) {
    const index = GROUP_BONUSES.findIndex((b) => b.percent === group.percent)
    const people =
      group.eligible > 0 || index < 0 ? `${group.eligible} pessoas` : groupBonusPeople(index)
    bonuses.push({ label: `${people} ganhando XP`, value: multiplierLabel(group.percent) })
  }
  if (event) {
    bonuses.push({
      label: `${event.name}, termina em ${event.remaining}`,
      value: multiplierLabel(event.percent)
    })
  }
  if (christmas > 0) {
    bonuses.push({ label: 'Seu badge de Natal', value: `+${multiplierLabel(christmas)}` })
  }
  return bonuses
}

function nextBonusText(group: VoiceXpInput['group']): string | null {
  const next = nextGroupBonus(group?.percent ?? 100)
  if (!next) return null
  const change = group ? 'sobe para' : 'você ganha'
  return `Com ${next.people} pessoas ganhando XP na call, ${change} ${multiplierLabel(next.percent)}.`
}

export function explainVoiceXp(input: VoiceXpInput): VoiceXpView {
  const { me, pauseReason, group, event, christmas } = input
  const percent = multiplierPercent({
    group: group?.percent,
    event: event?.percent,
    personal: christmas
  })
  const perMinute = (XP_PER_MINUTE * percent) / 100
  const minutes = minutesToNext(me.xp_into_level, me.xp_for_next, perMinute)
  const bonuses = activeBonuses(input)
  return {
    status: pauseReason
      ? { paused: true, ...PAUSE_HELP[pauseReason] }
      : { paused: false, text: `Ganhando ${number(perMinute)} XP por minuto` },
    remaining: `${missing(me)}, cerca de ${formatVoiceTime(minutes * 60)} de call.`,
    voiceTime: `${formatVoiceTime(me.voice_seconds)} de call no total`,
    bonuses,
    total: bonuses.length > 1 ? multiplierLabel(percent) : null,
    nextBonus: nextBonusText(group),
    groupTable: GROUP_BONUSES.map((b, i) => ({
      people: groupBonusPeople(i),
      value: multiplierLabel(b.percent),
      current: b.percent === group?.percent
    })),
    levelCost: `Cada nível pede mais XP: do ${me.level} para o ${me.level + 1} são ${number(me.xp_for_next)}, do ${me.level + 1} para o ${me.level + 2} são ${number(xpToNextLevel(me.level + 1))}.`
  }
}

/** O essencial numa frase, para o leitor de tela. */
export function voiceXpSummary(me: LevelProgress, pauseReason: XpPauseReason | null): string {
  const pause = pauseReason ? PAUSE_HELP[pauseReason] : null
  return `${pause ? `${pause.text}. ${pause.hint} ` : ''}${missing(me)}.`
}

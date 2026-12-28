// Cópia do desktop (frontend/src/renderer/src/features/serverlevel/lib/serverXpRules.ts): mantenha os dois iguais.
// As regras do XP do servidor que o app explica à pessoa. Quem dá o XP é o
// backend (internal/serverlevel e a função SQL server_level_cap, ADR 0016);
// serverXpRules.test.ts confere os números com o Go e com as migrations.

import { SILENCE_LIMIT_MINUTES } from '../../levels/lib/voiceXpRules'

export interface ServerXpRule {
  /** O nome da fonte no backend. */
  source: string
  label: string
  xp: number
  per: 'item' | 'minuto'
  /** Teto de XP por pessoa e por dia nesta fonte. */
  dailyLimit: number
  /** Rende uma vez só por pessoa no servidor (sair e voltar não repete). */
  once?: boolean
}

/** Gente ouvindo e sem estar parada para a call contar como cheia. */
export const PRESENCE_PEOPLE = 3

export const SERVER_XP_RULES: readonly ServerXpRule[] = [
  { source: 'membros', label: 'Membros novos', xp: 50, per: 'item', dailyLimit: 50, once: true },
  { source: 'mensagens', label: 'Mensagens', xp: 2, per: 'item', dailyLimit: 100 },
  // Figurinha e som contam ao serem adicionados ao servidor, não ao serem usados.
  { source: 'figurinhas', label: 'Figurinhas adicionadas', xp: 10, per: 'item', dailyLimit: 50 },
  { source: 'sons', label: 'Sons adicionados', xp: 10, per: 'item', dailyLimit: 50 },
  { source: 'voz', label: 'Tempo em call', xp: 1, per: 'minuto', dailyLimit: 120 },
  { source: 'live', label: 'Lives transmitidas', xp: 1, per: 'minuto', dailyLimit: 60 },
  { source: 'espectador', label: 'Lives assistidas', xp: 1, per: 'minuto', dailyLimit: 60 },
  {
    source: 'presenca',
    label: `Call com ${PRESENCE_PEOPLE} ou mais`,
    xp: 1,
    per: 'minuto',
    dailyLimit: 60
  }
]

/** Nome de uma fonte de XP (a desconhecida aparece com o nome cru). */
export function sourceLabel(source: string): string {
  return SERVER_XP_RULES.find((r) => r.source === source)?.label ?? source
}

/** "2 cada", "1 por min". */
export function xpText(rule: ServerXpRule): string {
  return `${rule.xp} ${rule.per === 'item' ? 'cada' : 'por min'}`
}

/** O limite por dia ("100"), ou "1 vez só". */
export function limitText(rule: ServerXpRule): string {
  return rule.once ? '1 vez só' : String(rule.dailyLimit)
}

/** Quanto custa passar do nível `level` para o seguinte (serverlevel/curve.go). */
export function serverXpToNextLevel(level: number): number {
  return 250 * level ** 2
}

/** "Cada nível pede mais XP: do 3 para o 4 são 2.250, do 4 para o 5 são 4.000." */
export function serverLevelCost(level: number): string {
  const cost = (l: number): string => serverXpToNextLevel(l).toLocaleString('pt-BR')
  return `Cada nível pede mais XP: do ${level} para o ${level + 1} são ${cost(level)}, do ${level + 1} para o ${level + 2} são ${cost(level + 1)}.`
}

/** De quem é o limite, quando zera e quem fica de fora (server_level_real, migration 000311). */
export const SERVER_XP_NOTE =
  'O limite é de cada pessoa e zera à meia-noite, no horário de Brasília. Bots e visitantes não contam.'

/** O que não conta ou é descontado (triggers da migration 000150, serverlevel/tracker.go). */
export const SERVER_XP_EXCLUSIONS: readonly string[] = [
  'Mensagem igual à anterior, repetida em menos de 1 hora',
  'Mensagem apagada em até 2 minutos: o XP dela sai',
  'Figurinha ou som apagado em até 24 horas: o XP dele sai',
  'Usar figurinhas e sons: o XP vem de adicionar novos ao servidor',
  'Sair do servidor e voltar: membro novo só conta uma vez',
  'Tempo em call mutado, ensurdecido ou sem mais ninguém ouvindo',
  'Live sem mais ninguém ouvindo na call, ou assistida por quem está ensurdecido',
  `Tempo em call ou em live depois de ${SILENCE_LIMIT_MINUTES} minutos sem falar`,
  'Eventos e bônus de XP: eles valem só para o nível de cada pessoa'
]

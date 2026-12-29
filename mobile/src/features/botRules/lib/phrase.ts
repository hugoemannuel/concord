// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/phrase.ts): mantenha os dois iguais.
import type { BotRule, RuleAction, RuleButton, Trigger, TriggerType } from '../api/rules'
import { isOwnButtonId } from './draft'
import { channelLabel, roleLabel, type Places } from './places'

// Uma regra em português: "Quando alguém entrar" e "mande uma mensagem em #geral".

const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export const dayName = (day: number): string => DAYS[day] ?? ''

export function joinWords(words: string[], last = 'e'): string {
  if (words.length < 2) return words[0] ?? ''
  return `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`
}

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

function everyText(minutes: number): string {
  if (minutes % 1440 === 0) return `A cada ${plural(minutes / 1440, 'dia')}`
  if (minutes % 60 === 0) return `A cada ${plural(minutes / 60, 'hora')}`
  return `A cada ${plural(minutes, 'minuto')}`
}

function scheduleText({ every_minutes, daily_at = '', weekdays = [] }: Trigger): string {
  if (every_minutes) return everyText(every_minutes)
  if (weekdays.length === 0 || weekdays.length === 7) return `Todo dia às ${daily_at}`
  return `${weekdays.some((d) => d === 0 || d === 6) && weekdays.length === 1 ? 'Todo' : 'Toda'} ${joinWords(weekdays.map(dayName))} às ${daily_at}`
}

const MATCH_TEXT = {
  contains: (text: string) => `Quando alguém escrever “${text}”`,
  equals: (text: string) => `Quando alguém escrever só “${text}”`,
  starts_with: (text: string) => `Quando uma mensagem começar com “${text}”`
}

/** Como o emoji personalizado aparece numa frase (o desenho fica na prévia). */
export const emojiWord = (emoji: string | undefined): string =>
  !emoji ? 'um emoji' : emoji.startsWith('<:') ? 'um emoji do servidor' : emoji

/** O id que o app inventa não diz nada a ninguém: sem o botão, fala que ele sumiu. */
function buttonText({ custom_id = '' }: Trigger, rules: BotRule[]): string {
  const lost = !custom_id || (isOwnButtonId(custom_id) && !buttonsIn(rules).some((b) => b.custom_id === custom_id))
  if (lost) return custom_id ? 'Quando alguém tocar num botão que não existe mais' : 'Quando alguém tocar num botão'
  return `Quando alguém tocar no botão “${buttonName(rules, custom_id)}”`
}

const TRIGGER_TEXT: Record<TriggerType, (t: Trigger, rules: BotRule[]) => string> = {
  command: (t) => `Quando alguém usar /${t.name || 'comando'}`,
  message: (t) => MATCH_TEXT[t.match ?? 'contains'](t.text || '…'),
  mention: () => 'Quando alguém chamar o bot',
  member_join: () => 'Quando alguém entrar',
  member_leave: () => 'Quando alguém sair',
  reaction: (t) => `Quando alguém reagir com ${emojiWord(t.emoji)}`,
  button: buttonText,
  schedule: scheduleText
}

export const triggerPhrase = (trigger: Trigger, rules: BotRule[] = []): string => TRIGGER_TEXT[trigger.type](trigger, rules)

const ACTION_TEXT: Record<RuleAction['type'], (a: RuleAction, places: Places | null) => string> = {
  reply: (a) => (a.ephemeral ? 'responda só para a pessoa' : 'responda'),
  send_message: (a, p) => `mande uma mensagem em ${channelLabel(p, a.channel_id)}`,
  dm: () => 'mande uma mensagem no privado da pessoa',
  react: (a) => `reaja com ${emojiWord(a.emoji)}`,
  add_role: (a, p) => `dê ${roleLabel(p, a.role_id)}`,
  remove_role: (a, p) => `tire ${roleLabel(p, a.role_id)}`,
  toggle_role: (a, p) => `dê ou tire ${roleLabel(p, a.role_id)}`,
  delete_message: () => 'apague a mensagem',
  random_reply: (a) => `responda com uma de ${plural(a.options?.length ?? 0, 'frase')}`,
  open_ticket: () => 'abra um ticket',
  close_ticket: () => 'feche o ticket'
}

export const actionPhrase = (action: RuleAction, places: Places | null): string => ACTION_TEXT[action.type](action, places)

export const actionsPhrase = (actions: RuleAction[], places: Places | null): string =>
  joinWords(actions.map((a) => actionPhrase(a, places)))

/** Todos os botões que disparam regra, das mensagens de todas as regras. */
export function buttonsIn(rules: BotRule[]): RuleButton[] {
  return rules
    .flatMap((r) => r.actions)
    .flatMap((a) => a.components ?? [])
    .flatMap((row) => row.components)
    // O de link pode guardar o custom_id de antes, para a pessoa voltar atrás.
    .filter((b) => b.style !== 5 && Boolean(b.custom_id))
}

export function buttonName(rules: BotRule[], customId: string | undefined): string {
  const found = buttonsIn(rules).find((b) => b.custom_id === customId)
  return found?.label || found?.emoji || customId || '…'
}

/** Botões que ninguém atende: quem tocar não vê nada acontecer. */
export function orphanButtons(rules: BotRule[]): RuleButton[] {
  const handled = new Set(rules.map((r) => (r.trigger.type === 'button' ? r.trigger.custom_id : null)))
  const seen = new Set<string>()
  return buttonsIn(rules).filter((b) => {
    const id = b.custom_id!
    if (handled.has(id) || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

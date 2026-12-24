// Menu do "/": os comandos dos bots do canal, os do Maestro e o /tts juntos,
// agrupados por bot. Puro; o estado mora no useCommandMenu.
import { MAESTRO_NAME, MUSIC_COMMANDS, type SlashSuggestion } from '../../music/lib/music'
import type { BotCommand, BotIdentity, CommandBot, CommandOption } from './types'

export interface CommandGroup {
  id: string
  name: string
  avatarUrl?: string | null
}

export interface MenuCommand extends SlashSuggestion {
  key: string
  group: CommandGroup
  /** Comando de um bot da comunidade; sem isto, é um dos nossos (vai como texto). */
  bot?: { bot: BotIdentity; command: BotCommand }
}

export interface CommandMenuState {
  /** Destaque escolhido (setas, mouse) e o texto para o qual ele vale. */
  choice: { input: string; index: number } | null
  /** Texto em que a lista foi fechada com Esc: volta quando o texto muda. */
  dismissed: string | null
}

export const COMMAND_MENU_IDLE: CommandMenuState = { choice: null, dismissed: null }

/** Com muitos bots, o resto aparece ao digitar. */
const MAX_ITEMS = 50

export const MAESTRO_GROUP: CommandGroup = { id: 'maestro', name: MAESTRO_NAME }
const SALINHA_GROUP: CommandGroup = { id: 'salinha', name: 'Salinha' }

const isMusic = (c: SlashSuggestion): boolean => MUSIC_COMMANDS.some((m) => m.command === c.command)

/** Os comandos do próprio app: Maestro e /tts. */
export function builtinMenuCommands(commands: SlashSuggestion[]): MenuCommand[] {
  return commands.map((c) => {
    const group = isMusic(c) ? MAESTRO_GROUP : SALINHA_GROUP
    return { ...c, group, key: `${group.id}:${c.command}` }
  })
}

const optionUsage = (o: CommandOption): string => (o.required ? `<${o.name}>` : `[${o.name}]`)

const usageOf = (c: BotCommand): string =>
  [`/${c.name}`, ...(c.options ?? []).map(optionUsage)].join(' ')

export function botMenuCommands(bots: CommandBot[]): MenuCommand[] {
  return bots.flatMap((bot) =>
    bot.commands.map((command) => ({
      key: `${bot.id}:${command.name}`,
      group: { id: bot.id, name: bot.display_name, avatarUrl: bot.avatar_url },
      command: `/${command.name}`,
      aliases: [],
      usage: usageOf(command),
      description: command.description,
      bot: { bot: { id: bot.id, display_name: bot.display_name, avatar_url: bot.avatar_url }, command }
    }))
  )
}

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const namesOf = (c: MenuCommand): string[] => [c.command, ...c.aliases].map((n) => plain(n).slice(1))

/** 0: começa com o texto; 1: tem o texto no meio; null: não tem. */
function rankOf(c: MenuCommand, query: string): number | null {
  const names = namesOf(c)
  if (names.some((n) => n.startsWith(query))) return 0
  return names.some((n) => n.includes(query)) ? 1 : null
}

/** Os que casam, com cada bot num grupo só: primeiro o grupo do melhor resultado. */
function search(query: string, commands: MenuCommand[]): MenuCommand[] {
  const found = commands
    .map((c) => ({ c, rank: rankOf(c, query) }))
    .filter((f) => f.rank !== null)
    .sort((a, b) => a.rank! - b.rank!)
    .map((f) => f.c)
  const groups = [...new Set(found.map((c) => c.group.id))]
  return groups.flatMap((id) => found.filter((c) => c.group.id === id)).slice(0, MAX_ITEMS)
}

/**
 * Comando nosso inteiro: sem destaque, para o Enter mandar como sempre. Comando
 * de bot inteiro: ele. Pela metade: o primeiro.
 */
function defaultHighlight(query: string, items: MenuCommand[]): number {
  const exact = items.filter((c) => namesOf(c).includes(query))
  if (exact.some((c) => !c.bot)) return -1
  return items.length === 0 ? -1 : Math.max(0, items.indexOf(exact[0]))
}

export function commandMenuView(
  input: string,
  commands: MenuCommand[],
  state: CommandMenuState
): { items: MenuCommand[]; highlight: number } {
  if (state.dismissed === input) return { items: [], highlight: -1 }
  const query = plain(input.slice(1)).trim()
  const items = /^\/\S*$/.test(input) ? search(query, commands) : typedBotCommands(input, commands)
  const chosen = state.choice?.input === input ? state.choice.index : null
  return { items, highlight: chosen ?? defaultHighlight(query, items) }
}

/** O item abre o grupo de um bot (é onde vai o título)? */
export const startsGroup = (items: MenuCommand[], index: number): boolean =>
  items[index - 1]?.group.id !== items[index].group.id

/** "/comando " digitado inteiro: os bots que o têm. Vazio se é um comando nosso, que vai como texto. */
function typedBotCommands(input: string, commands: MenuCommand[]): MenuCommand[] {
  const typed = /^\/(\S+)\s$/.exec(input)
  if (!typed) return []
  const exact = commands.filter((c) => namesOf(c).includes(plain(typed[1])))
  return exact.every((c) => c.bot) ? exact : []
}

/** O comando de bot a preencher logo que se digita "/comando ", se for um só. */
export function typedBotCommand(input: string, commands: MenuCommand[]): MenuCommand | null {
  const exact = typedBotCommands(input, commands)
  return exact.length === 1 ? exact[0] : null
}

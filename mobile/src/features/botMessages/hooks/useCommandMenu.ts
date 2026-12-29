import { useEffect, useMemo } from 'react'
import { MUSIC_COMMANDS } from '../../music/lib/music'
import { TTS_SUGGESTION } from '../../tts/lib/ttsCommand'
import { botMenuCommands, builtinMenuCommands, commandMenuItems, sentBotCommand, typedBotCommand, type MenuCommand } from '../lib/commandMenu'
import type { CommandBot } from '../lib/types'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'

const NO_BOTS: CommandBot[] = []
/** O Maestro só toca em canal de servidor. */
const MAESTRO = builtinMenuCommands(MUSIC_COMMANDS)
const TTS = builtinMenuCommands([TTS_SUGGESTION])

interface Options {
  room: string
  text: string
  /** Canal de servidor. */
  inServer: boolean
  /** Pode mandar /tts aqui. */
  canSendTTS?: boolean
  /** Editando uma mensagem: o "/" é só texto. */
  off: boolean
  /** Troca o texto do campo. */
  setText: (text: string) => void
}

export interface CommandMenuControls {
  items: MenuCommand[]
  pick: (command: MenuCommand) => void
  /** Texto digitado: "/comando " de um bot já abre o preenchimento. */
  onType: (text: string) => void
  /** Tocou em Enviar: true se era o comando de um bot (abriu o preenchimento em vez de mandar o texto). */
  takeSend: (text: string) => boolean
}

/** Menu do "/" no campo de mensagem: os comandos do Maestro, o /tts e os dos bots da sala. */
export function useCommandMenu({ room, text, inServer, canSendTTS = false, off, setText }: Options): CommandMenuControls {
  const bots = useCommandStore((s) => s.byRoom[room] ?? NO_BOTS)
  const commands = useMemo(() => [...(inServer ? MAESTRO : []), ...(canSendTTS ? TTS : []), ...botMenuCommands(bots)], [bots, inServer, canSendTTS])
  const typing = text.startsWith('/') && !off
  useEffect(() => {
    if (typing) void useCommandStore.getState().load(room)
  }, [typing, room])

  const pick = (command: MenuCommand): void => {
    if (!command.bot) return setText(`${command.command} `)
    setText('')
    useCommandFormStore.getState().open(room, command.bot.bot, command.bot.command)
  }
  const pickIf = (command: MenuCommand | null): boolean => {
    if (off || !command) return false
    pick(command)
    return true
  }

  return {
    items: typing ? commandMenuItems(text, commands) : [],
    pick,
    onType: (typed) => void pickIf(typedBotCommand(typed, commands)),
    takeSend: (sent) => pickIf(sentBotCommand(sent, commands))
  }
}

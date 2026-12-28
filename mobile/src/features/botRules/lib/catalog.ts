// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/catalog.ts): mantenha os dois iguais.
import type { ActionType, TriggerType } from '../api/rules'

// O que dispara uma regra e o que ela faz, em palavras de quem não programa. As
// combinações são as do servidor (backend/internal/botrules/parse_action.go).

export interface TriggerInfo {
  type: TriggerType
  label: string
  hint: string
}

export const TRIGGERS: TriggerInfo[] = [
  { type: 'member_join', label: 'Alguém entrar', hint: 'Para dar boas-vindas ou um cargo.' },
  { type: 'command', label: 'Alguém usar um comando', hint: 'Como /regras ou /sorteio.' },
  { type: 'message', label: 'Alguém escrever algo', hint: 'Uma palavra ou frase que você escolhe.' },
  { type: 'button', label: 'Alguém tocar num botão', hint: 'De uma mensagem do bot.' },
  { type: 'schedule', label: 'Chegar um horário', hint: 'Todo dia, em certos dias ou de tempos em tempos.' },
  { type: 'reaction', label: 'Alguém reagir', hint: 'Com um emoji que você escolhe.' },
  { type: 'mention', label: 'Alguém chamar o bot', hint: 'Mencionar, responder a ele ou escrever no privado dele.' },
  { type: 'member_leave', label: 'Alguém sair', hint: 'Para avisar num canal.' }
]

export interface ActionInfo {
  type: ActionType
  label: string
  hint: string
}

export const ACTIONS: ActionInfo[] = [
  { type: 'reply', label: 'Responder', hint: 'Ali mesmo, a quem disparou.' },
  { type: 'send_message', label: 'Mandar uma mensagem num canal', hint: 'Você escolhe o canal.' },
  { type: 'random_reply', label: 'Responder com uma frase sorteada', hint: 'Você escreve as frases.' },
  { type: 'dm', label: 'Mandar no privado', hint: 'De quem disparou.' },
  { type: 'toggle_role', label: 'Dar ou tirar um cargo', hint: 'Dá a quem não tem e tira de quem tem.' },
  { type: 'add_role', label: 'Dar um cargo', hint: 'A quem disparou.' },
  { type: 'remove_role', label: 'Tirar um cargo', hint: 'De quem disparou.' },
  { type: 'react', label: 'Reagir com um emoji', hint: 'Na mensagem da pessoa.' },
  { type: 'delete_message', label: 'Apagar a mensagem', hint: 'A que disparou a regra.' },
  { type: 'open_ticket', label: 'Abrir um ticket', hint: 'Um canal só da pessoa e da equipe.' },
  { type: 'close_ticket', label: 'Fechar o ticket', hint: 'Apaga o canal e as mensagens dele.' }
]

const WITH_PLACE: TriggerType[] = ['command', 'message', 'mention', 'reaction', 'button']
const WITH_PERSON: TriggerType[] = [...WITH_PLACE, 'member_join']

const ALLOWED: Partial<Record<ActionType, TriggerType[]>> = {
  reply: WITH_PLACE,
  random_reply: WITH_PLACE,
  dm: WITH_PERSON,
  add_role: WITH_PERSON,
  remove_role: WITH_PERSON,
  toggle_role: WITH_PERSON,
  react: ['message', 'mention', 'reaction'],
  delete_message: ['message', 'mention'],
  open_ticket: ['command', 'button'],
  close_ticket: ['command', 'button']
}

export const MAX_ACTIONS = 5

export const isAnswer = (type: ActionType): boolean => type === 'reply' || type === 'random_reply'

/** O que ainda dá para acrescentar: cabe no gatilho, e a resposta é uma só. */
export function actionsFor(trigger: TriggerType, taken: ActionType[] = []): ActionInfo[] {
  if (taken.length >= MAX_ACTIONS) return []
  const answered = taken.some(isAnswer)
  return ACTIONS.filter(({ type }) => (ALLOWED[type]?.includes(trigger) ?? true) && !(answered && isAnswer(type)))
}

/** "Só a pessoa vê" só existe em comando e botão. */
export const canWhisper = (trigger: TriggerType): boolean => trigger === 'command' || trigger === 'button'

/** Acontece num canal e com alguém que já pode ter cargo. */
export const hasConditions = (trigger: TriggerType): boolean => WITH_PLACE.includes(trigger)

export const actionLabel = (type: ActionType): string => ACTIONS.find((a) => a.type === type)?.label ?? type

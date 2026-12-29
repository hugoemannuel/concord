// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/variables.ts): mantenha os dois iguais.
import type { Trigger } from '../api/rules'

// As variáveis que valem em cada gatilho, com o nome que a pessoa entende.

export interface Variable {
  token: string
  label: string
}

const PERSON: Variable[] = [
  { token: '{usuario}', label: 'Pessoa (com aviso)' },
  { token: '{usuario.nome}', label: 'Nome da pessoa' }
]
const ALWAYS: Variable[] = [
  { token: '{servidor}', label: 'Nome do servidor' },
  { token: '{servidor.membros}', label: 'Quantos membros' },
  { token: '{canal}', label: 'Canal' },
  { token: '{membro.aleatorio}', label: 'Alguém sorteado' },
  { token: '{contador:total}', label: 'Contador' },
  { token: '{numero:1-100}', label: 'Número sorteado' },
  { token: '{aleatorio:um|outro}', label: 'Uma palavra sorteada' }
]

export function variablesFor(trigger: Trigger): Variable[] {
  const options = (trigger.type === 'command' ? (trigger.options ?? []) : [])
    .filter((o) => o.name)
    .map((o) => ({ token: `{opcao.${o.name}}`, label: `O que veio em “${o.name}”` }))
  const wrote = trigger.type === 'message' || trigger.type === 'mention'
  return [
    ...(trigger.type === 'schedule' ? [] : PERSON),
    ...options,
    ...(wrote ? [{ token: '{mensagem}', label: 'O que a pessoa escreveu' }] : []),
    ...ALWAYS
  ]
}

/** Põe `token` no lugar da seleção; `caret` é onde o cursor fica. */
export function insertAt(text: string, start: number, end: number, token: string): { text: string; caret: number } {
  return { text: text.slice(0, start) + token + text.slice(end), caret: start + token.length }
}

// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/problems.ts): mantenha os dois iguais.
import { ApiError } from '../../../shared/api/client'
import { isRecord } from '../../../shared/lib/listGuards'
import type { RuleProblem } from '../api/rules'

// Os erros do validador (feitos para quem escreve o JSON) nos campos do editor.

/** Os problemas de um pedido recusado; [] se a falha foi outra. */
export function problemsOf(err: unknown): RuleProblem[] {
  if (!(err instanceof ApiError) || !Array.isArray(err.body.errors)) return []
  return err.body.errors.filter(
    (p): p is RuleProblem => isRecord(p) && typeof p.path === 'string' && typeof p.message === 'string'
  )
}

/** O que dizer onde o texto do servidor fala do JSON. */
const FRIENDLY: [suffix: RegExp, text: string][] = [
  [/channel_id$/, 'Escolha um canal.'],
  [/role_id$/, 'Escolha um cargo.'],
  [/\.custom_id$/, 'Escolha um botão.'],
  [/\.url$/, 'O endereço precisa começar com https://.'],
  [/\.label$/, 'Escreva o texto do botão ou escolha um emoji.'],
  [/\.emoji$/, 'Escolha um emoji.']
]

function friendly({ path, message }: RuleProblem): string {
  if (message.startsWith('já existe')) return 'Outra regra já usa este.'
  if (/\.content$/.test(path) && message.startsWith('escreva')) return 'Escreva uma mensagem ou monte um cartão.'
  if (message === 'é obrigatório') return 'Preencha este campo.'
  return FRIENDLY.find(([suffix]) => suffix.test(path))?.[1] ?? message[0].toUpperCase() + message.slice(1)
}

/** Caminho dentro da regra ("actions[0].content") -> o que corrigir. */
export type FieldErrors = Record<string, string>

export function errorsOfRule(problems: RuleProblem[], index: number): FieldErrors {
  const prefix = `rules[${index}].`
  const errors: FieldErrors = {}
  for (const p of problems) {
    if (p.path.startsWith(prefix)) errors[p.path.slice(prefix.length)] ??= friendly(p)
  }
  return errors
}

/** Os erros de uma parte da regra, com o caminho a partir dela. */
export function errorsUnder(errors: FieldErrors, part: string): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors)
      .filter(([path]) => path.startsWith(`${part}.`) || path.startsWith(`${part}[`))
      .map(([path, text]) => [path.slice(part.length).replace(/^\./, ''), text])
  )
}

/** Por que salvar ou testar não deu certo, quando não é um campo. */
export function saveErrorText(err: unknown): string {
  const problems = problemsOf(err)
  if (problems.length > 0) return problems.map(friendly).join(' ')
  const { code, status } = (err ?? {}) as { code?: unknown; status?: unknown }
  if (code === 'not_in_server') return 'O bot e você precisam estar neste servidor, e você precisa ver o canal.'
  if (code === 'bot_suspended') return 'O time da Salinha parou este bot.'
  if (code === 'too_large') return 'As regras juntas ficaram grandes demais. Encurte os textos.'
  if (code === 'bot_not_found') return 'Este bot não existe mais.'
  return status === 429 ? 'Você fez isso muitas vezes seguidas. Espere um pouco.' : 'Não deu certo agora. Tente de novo.'
}

/** A parte da regra em que está o primeiro erro ("trigger", "actions[1]"…), na ordem da tela. (Só no app: a tela rola até ela.) */
export function errorPart(errors: FieldErrors): string | null {
  const parts = Object.keys(errors).map((path) => /^(actions\[\d+\]|[^.[]+)/.exec(path)?.[0] ?? path)
  const order = (part: string): number => (part === 'trigger' ? 0 : part.startsWith('actions') ? 1 + Number(/\d+/.exec(part)?.[0] ?? 0) : 100)
  return parts.sort((a, b) => order(a) - order(b))[0] ?? null
}

// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/preview.ts): mantenha os dois iguais.
import type { Embed } from '../../botMessages/lib/types'
import type { RuleAction, RuleEmbed } from '../api/rules'

// A mensagem como vai sair, com exemplos no lugar das variáveis. Quem monta a de
// verdade é o servidor (backend/internal/botrules/template.go).

export interface PreviewContext {
  username: string
  displayName: string
  serverName: string
  channelName: string
}

type Sample = (arg: string, ctx: PreviewContext) => string

const FIXED: Record<string, Sample> = {
  usuario: (_, c) => `@${c.username}`,
  'usuario.nome': (_, c) => c.displayName,
  servidor: (_, c) => c.serverName,
  'servidor.membros': () => '42',
  canal: (_, c) => `#${c.channelName}`,
  mensagem: () => 'o que a pessoa escreveu',
  'membro.aleatorio': () => '@alguém'
}

const WITH_ARG: Record<string, Sample> = {
  contador: () => '1',
  numero: (arg) => arg.split('-')[1] ?? arg,
  aleatorio: (arg) => arg.split('|')[0]
}

function sample(inner: string, ctx: PreviewContext): string | null {
  if (FIXED[inner]) return FIXED[inner]('', ctx)
  if (inner.startsWith('opcao.')) return `(${inner.slice('opcao.'.length)})`
  const colon = inner.indexOf(':')
  if (colon < 0) return null
  return WITH_ARG[inner.slice(0, colon)]?.(inner.slice(colon + 1), ctx) ?? null
}

/** De dentro para fora: {aleatorio:{usuario}|b} vira o nome da pessoa. */
export function fillSample(text: string, ctx: PreviewContext): string {
  let out = text
  for (let pass = 0; pass < 4; pass++) {
    const next = out.replace(/\{([^{}]*)\}/g, (whole, inner: string) => sample(inner, ctx) ?? whole)
    if (next === out) break
    out = next
  }
  return out
}

/** Sem as imagens: elas só passam pelo nosso servidor depois de a mensagem sair. */
function fillEmbed(e: RuleEmbed, fill: (text: string) => string): Embed {
  return {
    title: e.title && fill(e.title),
    description: e.description && fill(e.description),
    url: e.url,
    color: e.color,
    timestamp: e.timestamp,
    author: e.author && { name: fill(e.author.name), url: e.author.url },
    footer: e.footer && { text: fill(e.footer.text) },
    fields: e.fields?.map((f) => ({ name: fill(f.name), value: fill(f.value), inline: f.inline }))
  }
}

export interface PreviewMessage {
  content: string
  embeds: Embed[]
  /** Há imagem que só aparece depois de enviar. */
  hasImage: boolean
}

export function previewOf(action: RuleAction, ctx: PreviewContext): PreviewMessage {
  const fill = (text: string): string => fillSample(text, ctx)
  const embeds = action.embeds ?? []
  return {
    content: fill(action.type === 'random_reply' ? (action.options?.find(Boolean) ?? '') : (action.content ?? '')),
    embeds: embeds.map((e) => fillEmbed(e, fill)),
    hasImage: embeds.some((e) => e.image?.url || e.thumbnail?.url)
  }
}

/** Ações que viram uma mensagem. */
export const isMessage = (action: RuleAction): boolean =>
  ['reply', 'send_message', 'dm', 'random_reply', 'open_ticket'].includes(action.type)

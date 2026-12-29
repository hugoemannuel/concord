// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/methods.ts): o limite da mensagem mora aqui.
// A tabela do que um plugin pode pedir: permissão, limite de taxa, conferência
// dos valores e o que fazer. Método novo entra aqui, no SDK e no prompt da IA.
import type { PluginPermission } from '../permissions'
import { BridgeError } from './protocol'
import type { RateLimit } from './rateLimit'

export type NoticeKind = 'info' | 'sucesso' | 'erro'
export type PluginScope = 'servidor' | 'pessoa'

export interface PluginContext {
  servidor: { id: string; nome: string }
  canal: { id: string; nome: string }
  pessoa: { id: string; nome: string }
}

/** Quem cumpre os pedidos: o app de verdade ou a prévia do editor. */
export interface PluginHost {
  context: () => PluginContext
  /** Mostra o texto, pergunta à pessoa e envia; recusou, BridgeError('recusado'). */
  sendMessage: (text: string) => Promise<{ id: string }>
  read: (key: string, scope: PluginScope) => Promise<{ valor: unknown; versao: number }>
  write: (key: string, scope: PluginScope, value: unknown, version?: number) => Promise<{ versao: number }>
  remove: (key: string, scope: PluginScope) => Promise<void>
  notice: (text: string, kind: NoticeKind) => void
  resize: (size: { largura?: number; altura?: number }) => void
}

type Params = Record<string, unknown>

export interface BridgeMethod {
  /** null: não mostra nem muda nada da pessoa (só o tamanho do próprio painel). */
  permission: PluginPermission | null
  limit: RateLimit
  run: (host: PluginHost, params: Params) => unknown
}

/** O mesmo do servidor (backend/internal/message). */
const MAX_MESSAGE_CHARS = 4000
const MAX_VALUE_BYTES = 64 * 1024
const MAX_NOTICE_CHARS = 200
const KEY = /^[A-Za-z0-9._:-]{1,64}$/
const NOTICES: readonly string[] = ['info', 'sucesso', 'erro'] satisfies NoticeKind[]

const invalid = (detail: string): BridgeError => new BridgeError('parametro_invalido', detail)

function textParam(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.trim() === '') throw invalid('O texto está vazio.')
  if (value.length > max) throw invalid(`O texto passa de ${max} letras.`)
  return value.trim()
}

function keyParam(value: unknown): string {
  if (typeof value !== 'string' || !KEY.test(value)) {
    throw invalid('A chave deve ter de 1 a 64 letras sem acento, números, ponto, hífen, dois-pontos ou sublinhado.')
  }
  return value
}

const scopeParam = (value: unknown): PluginScope => (value === 'pessoa' ? 'pessoa' : 'servidor')

/** Só o que vira JSON, dentro do limite (o mesmo do servidor). */
function jsonParam(value: unknown): unknown {
  let text: string | undefined
  try {
    text = JSON.stringify(value)
  } catch {
    text = undefined
  }
  if (text === undefined) throw invalid('O valor precisa virar JSON.')
  if (new TextEncoder().encode(text).length > MAX_VALUE_BYTES) throw invalid('O valor passa de 64 KB.')
  return JSON.parse(text)
}

const sizeParam = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined

const versionParam = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined

const noticeKind = (value: unknown): NoticeKind =>
  typeof value === 'string' && NOTICES.includes(value) ? (value as NoticeKind) : 'info'

const per10s = (n: number): RateLimit => ({ n, perMs: 10_000 })

export const BRIDGE_METHODS: Record<string, BridgeMethod> = {
  contexto: { permission: 'contexto', limit: per10s(20), run: (host) => host.context() },
  'mensagens.enviar': {
    permission: 'mensagens.enviar',
    limit: { n: 5, perMs: 60_000 },
    run: (host, p) => host.sendMessage(textParam(p.texto, MAX_MESSAGE_CHARS))
  },
  // Só confere a permissão: quem manda as mensagens é a ponte (createBridge.emit).
  'mensagens.ouvir': { permission: 'mensagens.ler', limit: per10s(20), run: () => null },
  'armazenamento.ler': {
    permission: 'armazenamento',
    limit: per10s(60),
    run: (host, p) => host.read(keyParam(p.chave), scopeParam(p.de))
  },
  'armazenamento.gravar': {
    permission: 'armazenamento',
    limit: per10s(20),
    run: (host, p) => host.write(keyParam(p.chave), scopeParam(p.de), jsonParam(p.valor), versionParam(p.versao))
  },
  'armazenamento.apagar': {
    permission: 'armazenamento',
    limit: per10s(20),
    run: (host, p) => host.remove(keyParam(p.chave), scopeParam(p.de))
  },
  aviso: {
    permission: 'avisos',
    limit: { n: 5, perMs: 30_000 },
    run: (host, p) => host.notice(textParam(p.texto, MAX_NOTICE_CHARS), noticeKind(p.tipo))
  },
  tamanho: {
    permission: null,
    limit: per10s(20),
    run: (host, p) => host.resize({ largura: sizeParam(p.largura), altura: sizeParam(p.altura) })
  }
}

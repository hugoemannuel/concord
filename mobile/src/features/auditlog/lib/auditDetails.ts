// Adaptado do desktop (frontend/src/renderer/src/features/auditlog/lib/auditDetails.ts). Mudou lá, mude aqui.
import type { AuditChange, AuditEntry } from '../api/auditLog'
import { PERMISSION_GROUPS } from '../../servers/lib/permissionCatalog'
import { Perm, has, remove } from '../../servers/lib/permissions'
import { actionInfo } from './auditActions'
import { slowmodeLabel } from '../../servers/lib/channelNames'
import { DISAPPEARING_OPTIONS } from '../../disappearing/lib/disappearing'
import { IMAGE_POSITIONS } from '../../appearance/lib/imagePosition'
import { castigoEffectsLabel, durationLabel } from './castigoLabels'

/** Um campo que mudou: antes e depois já em texto. */
export interface ValueRow {
  label: string
  before?: string
  after?: string
}

/** Permissões: o que entrou e o que saiu (pelos rótulos da tela de cargos). */
export interface PermissionRow {
  label: string
  added: string[]
  removed: string[]
}

export type DetailRow = ValueRow | PermissionRow

const EMPTY = '—'
const yesNo = (v: unknown): string => (v ? 'Sim' : 'Não')
const text = (v: unknown): string => (v === undefined || v === null || v === '' ? EMPTY : String(v))

const CHANNEL_TYPE: Record<string, string> = { text: 'Texto', voice: 'Voz', forum: 'Fórum', topic: 'Tópico' }
const FORUM_SORT: Record<string, string> = { activity: 'Atividade recente', created: 'Mais novos' }
const RECURRENCE: Record<string, string> = {
  none: 'Não repete',
  daily: 'Todo dia',
  weekly: 'Toda semana',
  monthly: 'Todo mês'
}
const LINK_DURATION: Record<string, string> = { '2h': '2 horas', '6h': '6 horas', '12h': '12 horas', '24h': '1 dia' }
const COLOR_STYLE: Record<string, string> = { solid: 'Lisa', gradient: 'Degradê', holographic: 'Holográfica' }
/** Validade do convite, em segundos (0 = nunca vence). */
const INVITE_EXPIRY: Record<string, string> = {
  '0': 'Nunca',
  '1800': '30 minutos',
  '3600': '1 hora',
  '21600': '6 horas',
  '43200': '12 horas',
  '86400': '1 dia',
  '604800': '7 dias'
}
const EVENT_ACTIONS: [number, string][] = [
  [1, 'Criar'],
  [2, 'Editar'],
  [4, 'Excluir'],
  [8, 'Configurar']
]

function color(v: unknown): string {
  if (typeof v !== 'number') return 'sem cor'
  return `#${v.toString(16).padStart(6, '0').toUpperCase()}`
}

function minutes(v: unknown): string {
  const total = Number(v)
  if (!total) return EMPTY
  const h = Math.floor(total / 60)
  const m = total % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

function dateTime(v: unknown): string {
  if (!v) return EMPTY
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(String(v)))
}

function eventActions(v: unknown): string {
  const bits = Number(v)
  const names = EVENT_ACTIONS.filter(([bit]) => (bits & bit) !== 0).map(([, name]) => name)
  return names.length ? names.join(', ') : 'Nenhuma'
}

/** Fundo do servidor: a imagem (a URL é o que muda de uma para outra) ou o nome do degradê. */
const art = (v: unknown): string => {
  const value = String(v ?? '')
  if (!value) return 'padrão'
  return value.startsWith('/api/') ? 'imagem' : value
}

/** Cor do fundo do servidor feita à mão; vazia = a do tema. */
const autoColor = (v: unknown): string => (v ? String(v) : 'automática')

const imagePosition = (v: unknown): string => IMAGE_POSITIONS.find((p) => p.id === (v ?? ''))?.label ?? text(v)

/** Modo lento do canal: "Desligado" ou "30 s", "2 min", "6 h". */
const slowmode = (v: unknown): string => (Number(v) ? slowmodeLabel(Number(v)) : 'Desligado')

/** Prazo das mensagens temporárias: "Desativadas" ou "7 dias". */
const disappearing = (v: unknown): string =>
  DISAPPEARING_OPTIONS.find((o) => o.seconds === (Number(v) || null))?.label ?? 'Desativadas'

const lookup = (table: Record<string, string>) => (v: unknown) => table[String(v)] ?? text(v)

/** Rótulo e formato de cada campo que o backend grava (backend/internal/<domínio>/audit.go). */
const FIELDS: Record<string, { label: string; format: (v: unknown) => string }> = {
  name: { label: 'Nome', format: text },
  title: { label: 'Título', format: text },
  description: { label: 'Descrição', format: text },
  icon: { label: 'Ícone', format: (v) => (v ? 'imagem' : 'sem ícone') },
  emoji: { label: 'Emoji', format: (v) => (v ? String(v) : 'sem emoji') },
  type: { label: 'Tipo', format: lookup(CHANNEL_TYPE) },
  private: { label: 'Privado', format: yesNo },
  locked: { label: 'Fechado pela moderação', format: yesNo },
  pinned: { label: 'Fixado no topo', format: yesNo },
  guidelines: { label: 'Diretrizes', format: text },
  default_sort: { label: 'Ordem padrão', format: lookup(FORUM_SORT) },
  require_tag: { label: 'Etiqueta obrigatória', format: yesNo },
  tags: { label: 'Etiquetas', format: text },
  slowmode_seconds: { label: 'Modo lento', format: slowmode },
  disappearing_seconds: { label: 'Mensagens temporárias', format: disappearing },
  user_limit: { label: 'Limite de pessoas', format: (v) => (Number(v) ? String(v) : 'Sem limite') },
  age_restricted: { label: 'Canal 18+', format: yesNo },
  allow_view_once: { label: 'Visualização única', format: (v) => (v ? 'Ligada' : 'Desligada') },
  show_in_ranking: { label: 'Nome e ícone no rank global', format: (v) => (v ? 'Visíveis' : 'Ocultos') },
  color: { label: 'Cor', format: color },
  color_style: { label: 'Estilo da cor', format: lookup(COLOR_STYLE) },
  color_secondary: { label: 'Segunda cor', format: color },
  hoist: { label: 'Mostrar separado', format: yesNo },
  mentionable: { label: 'Qualquer pessoa pode mencionar', format: yesNo },
  auto_assign: { label: 'Atribuir a novos membros', format: yesNo },
  nick: { label: 'Apelido', format: (v) => (v ? String(v) : 'sem apelido') },
  channel: { label: 'Canal', format: text },
  category: { label: 'Categoria', format: text },
  overwrites: { label: 'Regras de permissão', format: text },
  synced_channels: { label: 'Canais que acompanharam', format: text },
  starts_at: { label: 'Início', format: dateTime },
  duration_minutes: { label: 'Duração', format: minutes },
  recurrence: { label: 'Repetição', format: (v) => (v ? lookup(RECURRENCE)(v) : EMPTY) },
  duration: { label: 'Duração do link', format: lookup(LINK_DURATION) },
  invite_name: { label: 'Link próprio', format: (v) => (v ? `/convite/${String(v)}` : 'sem link próprio') },
  invite_expires_in: { label: 'Vence em', format: lookup(INVITE_EXPIRY) },
  invite_max_uses: { label: 'Limite de usos', format: (v) => (Number(v) ? String(v) : 'Sem limite') },
  welcome_enabled: { label: 'Boas-vindas', format: (v) => (v ? 'Ligadas' : 'Desligadas') },
  welcome_message: { label: 'Mensagem', format: text },
  welcome_channels: { label: 'Canais sugeridos', format: text },
  rules: { label: 'Regras', format: text },
  rules_text: { label: 'Texto das regras', format: () => 'mudou' },
  rules_again: { label: 'Novo aceite das regras', format: () => 'pedido' },
  questions: { label: 'Perguntas', format: text },
  questions_text: { label: 'Texto das perguntas', format: () => 'mudou' },
  answer_roles: { label: 'Cargos das respostas', format: (v) => (v ? String(v) : 'nenhum') },
  can_speak: { label: 'Pode falar', format: yesNo },
  can_stream: { label: 'Câmera e tela', format: yesNo },
  event_actions: { label: 'Ações nos eventos', format: eventActions },
  banner: { label: 'Banner', format: art },
  traits: { label: 'Traços', format: text },
  games: { label: 'Jogos', format: text },
  profile_private: { label: 'Perfil privado', format: yesNo },
  strip: { label: 'Faixa', format: art },
  server_theme: { label: 'Tema de fundo', format: art },
  server_theme_image: { label: 'Imagem de fundo', format: art },
  server_theme_dim: { label: 'Escurecer a imagem', format: (v) => `${String(v)}%` },
  server_theme_colors: { label: 'Cor do fundo', format: autoColor },
  server_theme_border: { label: 'Cor da borda', format: autoColor },
  server_theme_text: { label: 'Cor do texto', format: autoColor },
  server_theme_blur: { label: 'Desfoque da imagem', format: (v) => (Number(v) ? `${String(v)} px` : 'Desligado') },
  server_theme_position: { label: 'Posição da imagem', format: imagePosition },
  tag_name: { label: 'Nome da tag', format: text },
  tag_badge: { label: 'Emblema da tag', format: text },
  tag_color: { label: 'Cor da tag', format: text },
  castigo_effects: { label: 'O que tirou', format: (v) => castigoEffectsLabel(String(v ?? '')) },
  castigo_duration: { label: 'Duração', format: (v) => durationLabel(Number(v)) }
}

/** Campos que só têm o valor novo (o castigo dado, o texto que mudou), mesmo fora da criação. */
const AFTER_ONLY = new Set(['castigo_effects', 'castigo_duration', 'rules_text', 'rules_again', 'questions_text'])

const PERMISSION_FIELDS: Record<string, string> = { permissions: 'Permissões', allow: 'Permitido', deny: 'Negado' }

/** Campos que a frase já conta (não repetem nos detalhes). */
const IN_SENTENCE = new Set(['role', 'mute', 'deaf', 'via'])

const PERMISSION_LABELS: [number, string][] = PERMISSION_GROUPS.flatMap((g) =>
  g.permissions.map((p): [number, string] => [Perm[p.name], p.label])
)

function permissionLabels(bits: number): string[] {
  return PERMISSION_LABELS.filter(([bit]) => has(bits, bit)).map(([, label]) => label)
}

function permissionRow(label: string, c: AuditChange): PermissionRow {
  const before = Number(c.before ?? 0)
  const after = Number(c.after ?? 0)
  return {
    label,
    added: permissionLabels(remove(after, before)),
    removed: permissionLabels(remove(before, after))
  }
}

/**
 * Na criação só há o "depois". Nas outras, o "antes" ausente é o vazio (o
 * backend não manda valor nulo: sem cor, sem apelido).
 */
function valueRow(e: AuditEntry, label: string, format: (v: unknown) => string, c: AuditChange): ValueRow {
  const row: ValueRow = { label }
  if (actionInfo(e.action).tone !== 'create' && !AFTER_ONLY.has(c.field)) row.before = format(c.before)
  row.after = format(c.after)
  return row
}

function changeRow(e: AuditEntry, c: AuditChange): DetailRow {
  if (PERMISSION_FIELDS[c.field]) return permissionRow(PERMISSION_FIELDS[c.field], c)
  if (c.field === 'primary_channel') return { label: 'Canal principal', after: text(e.channel_name) }
  const field = FIELDS[c.field] ?? { label: c.field, format: text }
  return valueRow(e, field.label, field.format, c)
}

/** O que mudou, pronto para a lista de detalhes (vazio = o item não abre). */
export function describeChanges(e: AuditEntry): DetailRow[] {
  const rows = e.changes.filter((c) => !IN_SENTENCE.has(c.field)).map((c) => changeRow(e, c))
  return e.reason ? [...rows, { label: 'Motivo', after: e.reason }] : rows
}

export const isPermissionRow = (row: DetailRow): row is PermissionRow => 'added' in row

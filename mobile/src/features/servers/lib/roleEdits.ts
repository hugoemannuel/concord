// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/roleEdits.ts). Mudou lá, mude aqui.
import type { RoleInput } from '../api/roles'
import type { Role } from './permissions'
import { roleColorStyle, type RoleColorStyle } from './roleLook'

// O que o editor de cargo guarda e manda: só o que a pessoa mexeu. O resto
// acompanha o cargo (se outro moderador o mudar, quem não editou aquele campo
// já vê o valor novo).

/** Campos que a pessoa mexeu no editor (ausente = não mexeu). */
export interface RoleEdits {
  name?: string
  color?: number | null
  colorStyle?: RoleColorStyle
  colorSecondary?: number | null
  hoist?: boolean
  mentionable?: boolean
  autoAssign?: boolean
  permissions?: number
}

/** O cargo como aparece no editor: as edições por cima do cargo. */
export interface RoleDraft {
  name: string
  color: number | null
  colorStyle: RoleColorStyle
  colorSecondary: number | null
  hoist: boolean
  mentionable: boolean
  autoAssign: boolean
  permissions: number
}

export function roleDraft(role: Role, edits: RoleEdits): RoleDraft {
  return {
    name: edits.name ?? role.name ?? '',
    // null é "sem cor" (uma edição); só undefined é "não mexeu".
    color: edits.color !== undefined ? edits.color : (role.color ?? null),
    colorStyle: edits.colorStyle ?? roleColorStyle(role.color_style),
    colorSecondary: edits.colorSecondary ?? role.color_secondary ?? null,
    hoist: edits.hoist ?? Boolean(role.hoist),
    mentionable: edits.mentionable ?? Boolean(role.mentionable),
    autoAssign: edits.autoAssign ?? Boolean(role.auto_assign),
    permissions: edits.permissions ?? role.permissions
  }
}

/** Só o que mudou vai para o servidor (nome sem espaços nas pontas). */
export function roleInputFor(role: Role, draft: RoleDraft): RoleInput {
  const input: RoleInput = {}
  if (draft.name !== (role.name ?? '')) input.name = draft.name.trim()
  if (colorChanged(role, draft)) Object.assign(input, colorInput(draft))
  if (draft.hoist !== Boolean(role.hoist)) input.hoist = draft.hoist
  if (draft.mentionable !== Boolean(role.mentionable)) input.mentionable = draft.mentionable
  if (draft.autoAssign !== Boolean(role.auto_assign)) input.auto_assign = draft.autoAssign
  if (draft.permissions !== role.permissions) input.permissions = draft.permissions
  return input
}

/** Só conta o que o estilo usa: a holográfica não tem cor para escolher. */
function colorChanged(role: Role, draft: RoleDraft): boolean {
  if (draft.colorStyle !== roleColorStyle(role.color_style)) return true
  if (draft.colorStyle === 'holographic') return false
  if (draft.color !== (role.color ?? null)) return true
  return draft.colorStyle === 'gradient' && draft.colorSecondary !== (role.color_secondary ?? null)
}

/**
 * A cor como o servidor espera: só `color` é a cor lisa (é o que os apps
 * antigos mandam), o degradê vai inteiro e tirar a cor é um campo próprio.
 */
function colorInput({ color, colorStyle, colorSecondary }: RoleDraft): RoleInput {
  if (colorStyle === 'holographic') return { color_style: colorStyle }
  if (color === null) return { clear_color: true }
  if (colorStyle === 'solid' || colorSecondary === null) return { color }
  return { color_style: colorStyle, color, color_secondary: colorSecondary }
}

/** Cores de partida do degradê, para quem ainda não tem as duas. */
const START_COLORS = [0x3498db, 0xe91e63] as const

/** Escolher um estilo: o degradê já nasce com as duas cores. */
export function styleEdits(draft: RoleDraft, style: RoleColorStyle): RoleEdits {
  if (style !== 'gradient') return { colorStyle: style }
  const color = draft.color ?? START_COLORS[0]
  const second = START_COLORS.find((c) => c !== color)
  return { colorStyle: style, color, colorSecondary: draft.colorSecondary ?? second }
}

/** Há alteração a salvar? */
export function isRoleDirty(role: Role, draft: RoleDraft): boolean {
  return Object.keys(roleInputFor(role, draft)).length > 0
}

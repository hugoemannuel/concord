// Cópia do desktop (frontend/src/renderer/src/features/memberProfiles/lib/memberProfile.ts): adaptado ao jeito que o app guarda os membros.
import type { User } from '../../auth/store/authStore'
import type { NameplateMode } from '../../../shared/lib/cosmetics'
import { DECORATION_NONE_ID } from '../../profile/lib/decorationCatalog'
import type { NoteMusic } from '../../noteMusic/lib/noteMusic'
import type { NameStyle } from '../../profile/lib/nameStyle'
import { resolveNameStyle } from '../../profile/lib/nameStyle'
import type { ProfileTheme } from '../../profile/lib/profileTheme'
import { resolveProfileTheme } from '../../profile/lib/profileTheme'

// Perfil por servidor (ADR 0051): só os campos sobrescritos; ausente = herda do
// perfil global. Tudo aqui é regra pura: quem resolve o que aparece em um
// servidor passa por estas funções. O nome é o apelido (serverNames).

/** Os campos sobrescritos, como vêm em `member_profile` de cada membro. */
export interface MemberProfile {
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns?: string | null
  bio?: string | null
  status_text?: string | null
  /** A música da nota deste servidor: só vale com status_text sobrescrito. */
  note_music?: NoteMusic | null
  links?: { url: string }[] | null
  name_style?: NameStyle | null
  profile_theme?: ProfileTheme | null
  /** "off" esconde a faixa só neste servidor. */
  nameplate_mode?: NameplateMode | null
  /** Faixa efetiva, quando depende do perfil do servidor. */
  nameplate_url?: string | null
  /** null/ausente = herda; "none" = desliga neste servidor; "<id>" = preset. */
  avatar_decoration_id?: string | null
  avatar_decoration_url?: string | null
  /** Imagem própria guardada: só a própria pessoa recebe. */
  nameplate_custom_url?: string | null
}

/** O perfil do servidor visto pelo editor (GET /servers/:id/profile). */
export interface MemberProfileView {
  server_id: string
  user_id: string
  profile: MemberProfile
  has_profile: boolean
  nickname: string | null
  can_change_nickname: boolean
}

/** A faixa num servidor: o modo sobrescrito manda; sem ele, herda. */
export function overlayNameplate(
  globalUrl: string | null | undefined,
  o: MemberProfile | null | undefined
): string | null {
  if (!o?.nameplate_mode) return o?.nameplate_url ?? globalUrl ?? null
  return o.nameplate_mode === 'off' ? null : (o.nameplate_url ?? null)
}

/** A moldura num servidor: "none" desliga aqui; sem sobrescrita, herda a global. */
export function overlayDecoration(
  globalUrl: string | null | undefined,
  o: MemberProfile | null | undefined
): string | null {
  if (o?.avatar_decoration_id === DECORATION_NONE_ID) return null
  return o?.avatar_decoration_url ?? globalUrl ?? null
}

/** A nota vale inteira: com texto próprio no servidor (vazio conta), a música é a de lá. */
export function overlayNoteMusic(globalMusic: NoteMusic | null | undefined, o: Pick<MemberProfile, 'status_text' | 'note_music'>): NoteMusic | null {
  const own = o.status_text !== undefined && o.status_text !== null
  return (own ? o.note_music : globalMusic) ?? null
}

interface ProfileFields {
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns?: string
  bio?: string
  status_text?: string
  note_music?: NoteMusic | null
  links?: { url: string }[]
  name_style?: Partial<NameStyle> | null
  profile_theme?: Partial<ProfileTheme> | null
  nameplate_url?: string | null
  avatar_decoration_id?: string | null
  avatar_decoration_url?: string | null
}

/** Um perfil (público ou o da sessão) com os campos do servidor por cima. */
export function overlayProfile<T extends ProfileFields>(
  source: T,
  o: MemberProfile | null | undefined
): T {
  if (!o) return source
  return {
    ...source,
    avatar_url: o.avatar_url ?? source.avatar_url,
    banner_url: o.banner_url ?? source.banner_url,
    banner_color: o.banner_color ?? source.banner_color,
    pronouns: o.pronouns ?? source.pronouns,
    bio: o.bio ?? source.bio,
    status_text: o.status_text ?? source.status_text,
    note_music: overlayNoteMusic(source.note_music, o),
    links: o.links ?? source.links,
    name_style: o.name_style ?? source.name_style,
    profile_theme: o.profile_theme ?? source.profile_theme,
    nameplate_url: overlayNameplate(source.nameplate_url, o),
    avatar_decoration_id:
      o.avatar_decoration_id === DECORATION_NONE_ID
        ? null
        : (o.avatar_decoration_id ?? source.avatar_decoration_id),
    avatar_decoration_url: overlayDecoration(source.avatar_decoration_url, o)
  }
}

interface MemberLookFields {
  avatar_url?: string | null
  name_style?: NameStyle
  nameplate_url?: string | null
  avatar_decoration_url?: string | null
  member_profile?: MemberProfile | null
}

/** O membro com a foto, a moldura, a faixa e o estilo do nome que escolheu para este servidor (se escolheu). */
export function withMemberProfile<T extends MemberLookFields>(member: T): T {
  const o = member.member_profile
  if (!o) return member
  return {
    ...member,
    avatar_url: o.avatar_url ?? member.avatar_url,
    name_style: o.name_style ?? member.name_style,
    nameplate_url: overlayNameplate(member.nameplate_url, o),
    avatar_decoration_url: overlayDecoration(member.avatar_decoration_url, o)
  }
}

interface FaceFields {
  avatar_url?: string | null
  avatar_decoration_url?: string | null
}

/** Alguém fora da lista de membros (autor da mensagem, pessoa na call) com a foto e a moldura do servidor. */
export function withServerLook<T extends FaceFields>(person: T, o: MemberProfile | null | undefined): T {
  if (!o) return person
  return { ...person, avatar_url: o.avatar_url ?? person.avatar_url, avatar_decoration_url: overlayDecoration(person.avatar_decoration_url, o) }
}

/** userId -> perfil de quem tem perfil no servidor. */
export function profilesFromMembers(members: readonly { user_id: string; member_profile?: MemberProfile | null }[]): Record<string, MemberProfile> {
  const map: Record<string, MemberProfile> = {}
  for (const m of members) if (m.member_profile) map[m.user_id] = m.member_profile
  return map
}

/** O usuário como aparece no servidor: o que o editor e a prévia mostram. */
export function effectiveUser(user: User, view: MemberProfileView | null): User {
  if (!view) return user
  const o = view.profile
  return {
    ...overlayProfile(user, o),
    display_name: view.nickname || user.display_name,
    // Apelido sem estilo próprio aparece sem estilo (a regra de sempre).
    name_style: o.name_style ?? (view.nickname ? resolveNameStyle(null) : user.name_style),
    nameplate_mode: o.nameplate_mode ?? user.nameplate_mode,
    // Só a imagem deste servidor: a global não pode ser apagada daqui.
    nameplate_custom_url: o.nameplate_custom_url ?? null
  }
}

/** Blocos do editor que dá para voltar ao padrão, um a um. */
export type MemberProfileField =
  | 'name'
  | 'banner_color'
  | 'profile_theme'
  | 'pronouns'
  | 'status_text'
  | 'bio'
  | 'links'
  | 'nameplate'
  | 'decoration'

/** O bloco está sobrescrito neste servidor? */
export function isOverridden(field: MemberProfileField, view: MemberProfileView | null): boolean {
  if (!view) return false
  const o = view.profile
  if (field === 'name') return nameOverridden(view)
  if (field === 'nameplate') return Boolean(o.nameplate_mode || o.nameplate_custom_url)
  if (field === 'decoration') {
    return o.avatar_decoration_id !== undefined && o.avatar_decoration_id !== null
  }
  return o[field] !== undefined && o[field] !== null
}

/** Sem CHANGE_NICKNAME o apelido não é da pessoa: "Voltar ao padrão" só cuida do estilo. */
function nameOverridden(view: MemberProfileView): boolean {
  return Boolean(view.profile.name_style) || Boolean(view.nickname && view.can_change_nickname)
}

/** O PATCH que volta o bloco ao padrão (a faixa tem rota de mídia própria). */
export function resetPatch(field: Exclude<MemberProfileField, 'nameplate'>): Record<string, null> {
  if (field === 'name') return { name_style: null }
  if (field === 'decoration') return { avatar_decoration_id: null }
  return { [field]: null }
}

/** O que o modal mudou: compara como JSON (listas e objetos). */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export interface FieldValues {
  pronouns: string
  bio: string
  status_text: string
  banner_color: string | null
  links: string[]
  name_style: NameStyle
  profile_theme: ProfileTheme
}

/** Os campos do perfil global, para saber o que é igual ao herdado. */
export function globalFieldValues(user: User, nickname: string | null): FieldValues {
  return {
    pronouns: user.pronouns ?? '',
    bio: user.bio ?? '',
    status_text: user.status_text ?? '',
    banner_color: user.banner_color ?? null,
    links: (user.links ?? []).map((l) => l.url),
    // Com apelido, herdar o estilo é ficar sem estilo.
    name_style: resolveNameStyle(nickname ? null : user.name_style),
    profile_theme: resolveProfileTheme(user.profile_theme)
  }
}

/**
 * Do que o modal aplicou ao corpo do PATCH: igual ao que já aparecia não muda
 * nada; igual ao global volta a herdar (null); diferente sobrescreve. Assim
 * abrir um modal e aplicar sem mexer não cria perfil de servidor.
 */
export function patchFromFields(
  next: Partial<FieldValues>,
  shown: FieldValues,
  inherited: FieldValues
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const key of Object.keys(next) as (keyof FieldValues)[]) {
    const value = next[key]
    if (same(value, shown[key])) continue
    if (same(value, inherited[key])) patch[key] = null
    else patch[key] = key === 'links' ? (value as string[]).map((url) => ({ url })) : value
  }
  return patch
}

export type NicknameAction = { change: false } | { change: true; nickname: string }

/** O que fazer com o apelido: o nome igual ao global tira o apelido (herda). */
export function nicknameAction(
  name: string | undefined,
  shownName: string,
  globalName: string
): NicknameAction {
  const trimmed = name?.trim()
  if (!trimmed || trimmed === shownName) return { change: false }
  return { change: true, nickname: trimmed === globalName ? '' : trimmed }
}

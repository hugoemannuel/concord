// Cópia do desktop (frontend/src/renderer/src/features/memberProfiles/lib/memberProfileApply.ts): aqui as imagens vão por fora.
import type { User } from '../../auth/store/authStore'
import { draftFromProfile, profilePayload, type ProfileFields } from '../../profile/lib/profileValidation'
import {
  effectiveUser,
  globalFieldValues,
  nicknameAction,
  patchFromFields,
  type FieldValues,
  type MemberProfileView
} from './memberProfile'

// "Aplicar" no perfil de um servidor: o apelido e depois os campos, cada um pelo caminho dele. Só vai o que mudou.

export interface ServerApplyDeps {
  user: () => User | null
  view: () => MemberProfileView | null
  patch: (body: Record<string, unknown>) => Promise<MemberProfileView>
  setNickname: (nickname: string) => Promise<string | null>
  commit: (view: MemberProfileView) => void
}

const FIELD_KEYS: (keyof FieldValues)[] = [
  'pronouns',
  'bio',
  'status_text',
  'banner_color',
  'links',
  'name_style',
  'profile_theme'
]

function pick(source: FieldValues, keys: (keyof FieldValues)[]): Partial<FieldValues> {
  const out: Record<string, unknown> = {}
  for (const key of keys) out[key] = source[key]
  return out as Partial<FieldValues>
}

const sameStyle = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Apelido primeiro: ele decide o que é "herdar" no estilo do nome. */
async function saveNickname(
  name: string | undefined,
  user: User,
  view: MemberProfileView,
  deps: ServerApplyDeps
): Promise<string | null> {
  const action = nicknameAction(name, view.nickname || user.display_name, user.display_name)
  if (!action.change || !view.can_change_nickname) return view.nickname
  const nickname = await deps.setNickname(action.nickname)
  deps.commit({ ...view, nickname })
  return nickname
}

/** Texto igual ao global volta a herdar, mas isso levaria a música da nota daqui: aí ele fica gravado. */
function keepServerNote(body: Record<string, unknown>, view: MemberProfileView, user: User): void {
  if (body.status_text === null && view.profile.note_music) body.status_text = user.status_text ?? ''
}

/** Salva o que o modal mudou; erro sobe para quem mostra. */
export async function applyMemberFields(fields: Partial<ProfileFields>, deps: ServerApplyDeps): Promise<void> {
  const user = deps.user()
  const view = deps.view()
  if (!user || !view) return
  const nickname = await saveNickname(fields.display_name, user, view, deps)
  const before = draftFromProfile(effectiveUser(user, view))
  const shown = draftFromProfile(effectiveUser(user, { ...view, nickname }))
  const next = profilePayload({ ...before, ...fields })
  // Tirar o apelido sem mexer no estilo devolve o estilo global: nada a gravar.
  const keepsStyle = view.nickname && !nickname && sameStyle(next.name_style, before.name_style)
  const keys = FIELD_KEYS.filter((key) => key in fields && !(key === 'name_style' && keepsStyle))
  const body = patchFromFields(pick(next, keys), shown, globalFieldValues(user, nickname))
  keepServerNote(body, view, user)
  if (Object.keys(body).length > 0) deps.commit(await deps.patch(body))
}

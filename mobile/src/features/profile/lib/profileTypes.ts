import type { NoteMusic } from '../../noteMusic/lib/noteMusic'
import type { NameStyle } from './nameStyle'
import type { ProfileTheme } from './profileTheme'

/**
 * O que o cartão mostra, igual para o próprio usuário (/users/me) e para os outros
 * (/users/:id/profile). O servidor manda estilo e tema do jeito que foram salvos: quem desenha passa
 * por resolveNameStyle e resolveProfileTheme antes de usar.
 */
export interface ProfileAppearance {
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns?: string
  bio?: string
  status_text?: string
  /** A música da nota; ausente = sem música. */
  note_music?: NoteMusic | null
  /** O backend manda cada link como { url }. */
  links?: { url: string }[]
  name_style?: Partial<NameStyle> | null
  profile_theme?: Partial<ProfileTheme> | null
}

export interface ProfileData extends ProfileAppearance {
  id: string
  username: string
  display_name: string
  is_bot?: boolean
  /** Faixa atrás do nome nas listas (cosmético). */
  nameplate_url?: string | null
  /** Moldura animada por cima da foto (cosmético). */
  avatar_decoration_url?: string | null
  /** Quando criou a conta (o "Membro desde · na Salinha" do cartão). */
  created_at?: string
  /** Vínculo de quem vê com a pessoa (só no /users/:id/profile; sem vínculo, sem o @). */
  relationship?: 'self' | 'friend' | 'shared_server' | 'official_server' | 'official_owner' | 'none'
}

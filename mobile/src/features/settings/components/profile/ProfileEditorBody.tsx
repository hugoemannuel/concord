import { useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { resolveNameplateMode } from '../../../../shared/lib/cosmetics'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Banner } from '../../../../shared/ui/Banner'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { User } from '../../../auth/store/authStore'
import type { MemberProfileField } from '../../../memberProfiles/lib/memberProfile'
import type { NoteMusicTarget } from '../../../noteMusic/lib/target'
import type { ProfileImageKind } from '../../../profile/api/profileImages'
import { ProfileCard } from '../../../profile/components/card/ProfileCard'
import { StyledName } from '../../../profile/components/name/StyledName'
import { useCardPresence } from '../../../profile/hooks/useCardPresence'
import { SPOT_PLACEHOLDER } from '../../../profile/lib/cardSpots'
import { decorationById, DECORATION_NONE_ID } from '../../../profile/lib/decorationCatalog'
import { draftFromProfile } from '../../../profile/lib/profileValidation'
import type { ProfileEditing } from '../../hooks/useProfileApply'
import { linksSummary, nameStyleSummary, textSummary, themeName } from '../../lib/profileTiles'
import { DecorationSheet } from './cosmetics/DecorationSheet'
import { NAMEPLATE_LABEL, NameplateSheet } from './cosmetics/NameplateSheet'
import { ProfileEditModal, type ProfileModalId } from './ProfileEditModal'
import { MediaTiles, Tile } from './ProfileTiles'
import { SoundTiles } from './SoundTiles'

const REMOVE_TEXT: Record<ProfileImageKind, string> = {
  avatar: 'Seu perfil volta a mostrar a inicial do seu nome.',
  banner: 'O banner volta a mostrar a cor escolhida (ou o degradê padrão).'
}

/** O que muda no editor quando o perfil é o de um servidor. */
export interface ServerProfileMode {
  /** Ao lado de cada bloco: "Herdado" ou "Voltar ao padrão". */
  aside: (field: MemberProfileField) => ReactNode
  removable: Record<ProfileImageKind, boolean>
  /** A moldura gravada neste servidor (null = herda) e a do global. */
  decoration: { own: string | null; globalId: string | null }
  nameLocked: boolean
  /** A música da nota deste servidor. */
  noteMusic: (text: string) => NoteMusicTarget
}

type Open = ProfileModalId | 'decoration' | 'nameplate'

/** A folha do bloco tocado. */
function EditorSheet({ id, user, editing, server, onClose }: { id: Open; user: User; editing: ProfileEditing; server?: ServerProfileMode; onClose: () => void }) {
  if (id === 'nameplate') return <NameplateSheet user={user} editing={editing} onClose={onClose} />
  if (id === 'decoration') return <DecorationEditor user={user} editing={editing} server={server} onClose={onClose} />
  return <ProfileEditModal key={id} id={id} user={user} busy={editing.saving} nameLocked={server?.nameLocked} noteMusic={server?.noteMusic} onApply={editing.apply} onClose={onClose} />
}

function DecorationEditor({ user, editing, server, onClose }: { user: User; editing: ProfileEditing; server?: ServerProfileMode; onClose: () => void }) {
  return (
    <DecorationSheet
      name={user.display_name || user.username}
      avatarUrl={user.avatar_url}
      current={server ? server.decoration.own : (user.avatar_decoration_id ?? DECORATION_NONE_ID)}
      inherit={server && { globalId: server.decoration.globalId }}
      busy={editing.saving}
      onApply={(id) => editing.setDecoration(!server && id === DECORATION_NONE_ID ? null : id)}
      onClose={onClose}
    />
  )
}

/**
 * O cartão como os outros veem e, embaixo, os blocos de personalização. Cada bloco abre o editor dele (folha
 * de baixo com prévia ao vivo e "Aplicar", que já salva); avatar e banner abrem o seletor de imagem do aparelho.
 */
export function ProfileEditorBody({ editing, server }: { editing: ProfileEditing; server?: ServerProfileMode }) {
  const presence = useCardPresence(editing.user?.id ?? '')
  const [open, setOpen] = useState<Open | null>(null)
  const [removing, setRemoving] = useState<ProfileImageKind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { user } = editing
  if (!user) return null
  const draft = draftFromProfile(user)
  const tile = (id: Open, field: MemberProfileField) => ({ onPress: () => setOpen(id), aside: server?.aside(field) })
  const remove = async (kind: ProfileImageKind): Promise<void> => setError(await editing.removeImage(kind))
  return (
    <View style={styles.section}>
      <ProfileCard profile={user} status={presence} />
      {editing.saving ? (
        <Text accessibilityRole="progressbar" style={styles.saving}>
          {editing.progress === null ? 'Salvando…' : `Enviando… ${Math.round(editing.progress * 100)}%`}
        </Text>
      ) : null}
      {error ? <Banner message={error} /> : null}

      <MediaTiles user={user} busy={editing.saving} removable={server?.removable} onPick={(kind) => void editing.pickImage(kind).then(setError)} onRemove={(kind) => (server ? void remove(kind) : setRemoving(kind))} />

      <Tile title="Moldura de avatar" value={decorationById(user.avatar_decoration_id)?.name ?? null} empty="Nenhuma" label="Mudar moldura de avatar" {...tile('decoration', 'decoration')} />
      <Tile title="Faixa" value={NAMEPLATE_LABEL[resolveNameplateMode(user.nameplate_mode)]} label="Mudar a faixa" {...tile('nameplate', 'nameplate')} />
      <Tile title="Cor do banner" value={draft.banner_color ?? 'Padrão'} label="Mudar a cor do banner" {...tile('banner_color', 'banner_color')} />
      <Tile title="Tema do perfil" value={themeName(draft.profile_theme)} label="Mudar o tema do perfil" {...tile('theme', 'profile_theme')} />
      <Tile
        title="Nome de exibição"
        preview={<StyledName name={draft.display_name || user.username} nameStyle={draft.name_style} style={styles.name} />}
        value={nameStyleSummary(draft.name_style)}
        label="Editar nome de exibição e estilo"
        {...tile('name', 'name')}
      />
      <Tile title="Pronomes" value={textSummary(draft.pronouns)} empty={SPOT_PLACEHOLDER.pronouns} label="Editar pronomes" {...tile('pronouns', 'pronouns')} />
      <Tile title="Nota" value={textSummary(draft.status_text)} empty={SPOT_PLACEHOLDER.note} label="Editar nota" {...tile('note', 'status_text')} />
      <Tile title="Sobre mim" value={textSummary(draft.bio)} empty={SPOT_PLACEHOLDER.bio} label="Editar sobre mim" {...tile('bio', 'bio')} />
      <Tile title="Links" value={linksSummary(draft.links)} empty={SPOT_PLACEHOLDER.links} label="Editar links" {...tile('links', 'links')} />
      {/* Os sons são da conta: num servidor valem os mesmos. */}
      {server ? null : <SoundTiles user={user} />}

      {open ? <EditorSheet id={open} user={user} editing={editing} server={server} onClose={() => setOpen(null)} /> : null}
      {removing ? (
        <ConfirmSheet title={`Remover ${removing}?`} confirmLabel={`Remover ${removing}`} onConfirm={() => remove(removing)} onClose={() => setRemoving(null)}>
          {REMOVE_TEXT[removing]}
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  saving: { color: colors.textMuted, fontSize: fontSize.sm }
})

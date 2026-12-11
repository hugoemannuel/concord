import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { CategoryPrivacy } from '../../api/categories'
import type { ChannelCategory } from '../../api/channels'
import type { ServerMember } from '../../api/members'
import { privacyOf, saveCategoryForm } from '../../lib/categoryPrivacy'
import { everyoneRole } from '../../lib/permissions'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { RoleChecklist } from './RoleChecklist'

const NONE: never[] = []
const MAX_MATCHES = 6

const matches = (member: ServerMember, term: string): boolean => [member.nickname, member.display_name, member.username].some((value) => value?.toLowerCase().includes(term))

/** Membros escolhidos, com busca para acrescentar mais (o MemberPicker do desktop). */
function MemberPicker({ serverId, memberIds, onChange }: { serverId: string; memberIds: string[]; onChange: (ids: string[]) => void }) {
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const [term, setTerm] = useState('')
  const search = term.trim().toLowerCase()
  const found = search ? members.filter((m) => !memberIds.includes(m.user_id) && matches(m, search)).slice(0, MAX_MATCHES) : []
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Membros</Text>
      <TextInput accessibilityLabel="Buscar membro" placeholder="Buscar membro" placeholderTextColor={colors.textFaint} value={term} onChangeText={setTerm} style={styles.search} />
      {found.map((m) => (
        <Pressable
          key={m.user_id}
          accessibilityRole="button"
          onPress={() => {
            onChange([...memberIds, m.user_id])
            setTerm('')
          }}
          style={({ pressed }) => [styles.found, pressed && styles.pressed]}
        >
          <Text style={styles.text}>{serverDisplayName(m, m)}</Text>
        </Pressable>
      ))}
      <View style={styles.chips}>
        {memberIds.map((id) => {
          const member = members.find((m) => m.user_id === id)
          const name = member ? serverDisplayName(member, member) : 'Membro'
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Tirar ${name}`} onPress={() => onChange(memberIds.filter((item) => item !== id))} style={styles.chip}>
              <Text style={styles.chipText}>{name}</Text>
              <Ionicons name="close" size={14} color={colors.textMuted} />
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

/** A opção "Categoria privada" e a escolha de quem pode ver. */
function PrivacyFields({ serverId, value, onChange }: { serverId: string; value: CategoryPrivacy; onChange: (v: CategoryPrivacy) => void }) {
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NONE)
  return (
    <View style={styles.box}>
      <SwitchRow title="Categoria privada" description="Só os cargos e membros escolhidos veem esta categoria. Os canais vinculados, de texto e de voz, acompanham." value={value.private} onChange={(on) => onChange({ ...value, private: on })} />
      {value.private ? (
        <>
          <RoleChecklist label="Cargos" roles={roles} roleIds={value.role_ids} onChange={(role_ids) => onChange({ ...value, role_ids })} empty="Nenhum cargo ainda. Crie cargos em Configurações do servidor." />
          <MemberPicker serverId={serverId} memberIds={value.member_ids} onChange={(member_ids) => onChange({ ...value, member_ids })} />
        </>
      ) : null}
    </View>
  )
}

interface CategoryFormSheetProps {
  serverId: string
  category?: ChannelCategory
  /** Mudar quem vê exige também Gerenciar cargos (ao criar, sempre aparece). */
  canManageRoles: boolean
  onClose: () => void
}

/** Criar ou editar categoria: nome e, para quem pode mexer em quem vê, a opção de privada. */
export function CategoryFormSheet({ serverId, category, canManageRoles, onClose }: CategoryFormSheetProps) {
  const everyoneId = everyoneRole(useServerRolesStore((s) => s.byServer[serverId] ?? NONE))?.id
  const [before] = useState(() => privacyOf(category, everyoneId))
  const [privacy, setPrivacy] = useState(before)
  const [name, setName] = useState(category?.name ?? '')
  const [busy, setBusy] = useState(false)
  const title = category ? 'Editar categoria' : 'Criar categoria'
  const submit = async (): Promise<void> => {
    if (busy || !name.trim()) return
    setBusy(true)
    try {
      await saveCategoryForm(serverId, category, name.trim(), before, privacy)
      void useServersStore.getState().loadChannels(serverId)
      onClose()
    } catch {
      showToast('Não foi possível alterar as categorias.', 'error')
      setBusy(false)
    }
  }
  return (
    <ModalSheet title={title} onClose={busy ? undefined : onClose}>
      <View style={styles.form}>
        <Input label="Nome da categoria" value={name} onChangeText={setName} maxLength={100} />
        {!category || canManageRoles ? <PrivacyFields serverId={serverId} value={privacy} onChange={setPrivacy} /> : null}
        <View style={styles.actions}>
          <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
          <Button title={title} onPress={() => void submit()} disabled={busy || !name.trim()} />
        </View>
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  box: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  field: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  found: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md },
  pressed: { opacity: 0.75 },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.08)' },
  chipText: { color: colors.textNormal, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})

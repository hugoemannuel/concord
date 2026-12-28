import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../../shared/ui/KeyboardScreen'
import { UnsavedGuard, useUnsavedMark } from '../../../../shared/ui/UnsavedGuard'
import { useRoleEdits } from '../../hooks/useRoleEdits'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { canGrant, Perm, type Role } from '../../lib/permissions'
import { deleteServerRole } from '../../lib/roleActions'
import { adminPermBlockedReason } from '../../lib/roleAutoAssign'
import { isManagedRole } from '../../lib/roleList'
import type { ServerAccess } from '../../lib/serverAccess'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { PermissionList } from './PermissionList'
import { RoleDisplayTab } from './RoleDisplayTab'
import { RoleMembers } from './RoleMembers'

type Tab = 'display' | 'permissions' | 'members'
const EVERYONE_TABS: { id: Tab; label: string }[] = [{ id: 'permissions', label: 'Permissões' }]
const ROLE_TABS: { id: Tab; label: string }[] = [
  { id: 'display', label: 'Exibição' },
  { id: 'permissions', label: 'Permissões' },
  { id: 'members', label: 'Membros' }
]

function Tabs({ tabs, active, onChange }: { tabs: { id: Tab; label: string }[]; active: Tab; onChange: (tab: Tab) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map((t) => (
        <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: active === t.id }} onPress={() => onChange(t.id)} style={[styles.tab, active === t.id && styles.tabOn]}>
          <Text style={[styles.tabText, active === t.id && styles.tabTextOn]}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Os avisos de cargo acima do seu e de cargo fixo (o dos bots). */
function Notices({ role, manageable }: { role: Role; manageable: boolean }) {
  return (
    <>
      {manageable ? null : <Text style={[styles.notice, styles.warning]}>Este cargo está acima do seu: você pode ver, mas não editar.</Text>}
      {role.bot_id ? (
        <Text style={styles.notice}>
          Este cargo é do bot <Text style={styles.strong}>{role.name}</Text>: ninguém mais o recebe, e ele sai junto com o bot. Para tirar o bot, vá em Bots.
        </Text>
      ) : null}
      {role.is_system ? (
        <Text style={styles.notice}>
          O cargo <Text style={styles.strong}>{role.name}</Text> é fixo do servidor e exclusivo para bots: fica sempre abaixo dos demais cargos e não pode ser apagado nem atribuído a outros usuários.
        </Text>
      ) : null}
    </>
  )
}

function UnsavedBar({ saving, canSave, onSave, onReset }: { saving: boolean; canSave: boolean; onSave: () => void; onReset: () => void }) {
  const insets = useSafeAreaInsets()
  useUnsavedMark()
  return (
    <View style={[styles.unsaved, { paddingBottom: spacing.md + insets.bottom }]}>
      <Text style={styles.unsavedText}>Cuidado: você tem alterações não salvas.</Text>
      <View style={styles.unsavedActions}>
        <Button title="Redefinir" variant="secondary" onPress={onReset} disabled={saving} />
        <Button title={saving ? 'Salvando...' : 'Salvar alterações'} onPress={onSave} disabled={saving || !canSave} />
      </View>
    </View>
  )
}

function EditorHeader({ role, manageable, onBack, onDelete }: { role: Role; manageable: boolean; onBack: () => void; onDelete: () => void }) {
  const title = role.is_default ? 'Permissões padrão (@everyone)' : `Editar cargo — ${role.name ?? ''}`
  const deletable = !role.is_default && !isManagedRole(role) && manageable
  return (
    <View style={styles.header}>
      <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
      <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {deletable ? <IconButton icon="trash-outline" label="Apagar" danger onPress={onDelete} /> : null}
    </View>
  )
}

interface TabBodyProps {
  tab: Tab
  serverId: string
  role: Role
  access: ServerAccess
  manageable: boolean
  edits: ReturnType<typeof useRoleEdits>
}

function TabBody({ tab, serverId, role, access, manageable, edits }: TabBodyProps) {
  const canAdmin = access.isOwner || access.can(Perm.ADMINISTRATOR)
  if (tab === 'display') return <RoleDisplayTab serverId={serverId} role={role} draft={edits.draft} onChange={edits.change} disabled={!manageable} canAdmin={canAdmin} />
  if (tab === 'permissions') return <PermissionList value={edits.draft.permissions} onChange={(v) => edits.change('permissions', v)} canToggle={(bit) => manageable && canGrant(access.perms, bit)} adminBlockedReason={adminPermBlockedReason(edits.draft.autoAssign)} />
  return <RoleMembers serverId={serverId} role={role} manageable={manageable} access={access} />
}

function Editor({ serverId, role, access, onBack, onDeleted }: { serverId: string; role: Role; access: ServerAccess; onBack: () => void; onDeleted: () => void }) {
  const [tab, setTab] = useState<Tab>('display')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const edits = useRoleEdits(serverId, role)
  const manageable = access.canManage(role)
  const active = role.is_default ? 'permissions' : tab
  const remove = async (): Promise<void> => {
    try {
      await deleteServerRole(serverId, role.id)
      showToast('Cargo apagado.')
      onDeleted()
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível apagar o cargo.'), 'error')
    }
  }
  return (
    <>
      <EditorHeader role={role} manageable={manageable} onBack={onBack} onDelete={() => setConfirmDelete(true)} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Notices role={role} manageable={manageable} />
        <Tabs tabs={role.is_default ? EVERYONE_TABS : ROLE_TABS} active={active} onChange={setTab} />
        <TabBody tab={active} serverId={serverId} role={role} access={access} manageable={manageable} edits={edits} />
      </ScrollView>
      {edits.dirty && manageable ? <UnsavedBar saving={edits.saving} canSave={edits.draft.name.trim() !== ''} onSave={() => void edits.save()} onReset={edits.reset} /> : null}
      {confirmDelete ? (
        <ConfirmSheet title={`Apagar cargo ${role.name ?? ''}`} confirmLabel="Apagar cargo" onClose={() => setConfirmDelete(false)} onConfirm={remove}>
          Quem tem o cargo <Text style={styles.strong}>{role.name}</Text> perde as permissões dele, e as regras dos canais que usavam este cargo são removidas.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

/** O editor de um cargo em tela cheia (Configurações do servidor › Cargos › cargo). */
export function RoleEditorScreen({ serverId, roleId, onBack }: { serverId: string; roleId: string | undefined; onBack: () => void }) {
  const access = useServerSettingsAccess(serverId)
  const role = useServerRolesStore((s) => s.byServer[serverId]?.find((r) => r.id === roleId))
  const allowed = access.isOwner || access.can(Perm.MANAGE_ROLES)
  return (
    <KeyboardScreen style={styles.screen}>
      {role && allowed ? (
        <UnsavedGuard key={role.id} onBack={onBack}>{(back) => <Editor serverId={serverId} role={role} access={access} onBack={back} onDeleted={onBack} />}</UnsavedGuard>
      ) : (
        <>
          <View style={styles.header}>
            <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
            <Text accessibilityRole="header" style={styles.title}>
              Cargos
            </Text>
          </View>
          <Text style={styles.empty}>{allowed ? 'Este cargo não existe mais.' : 'Você não tem acesso a esta seção.'}</Text>
        </>
      )}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 3 },
  notice: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.04), color: colors.textSecondary, fontSize: fontSize.xs },
  warning: { borderColor: 'rgba(245,158,11,0.3)', backgroundColor: 'rgba(245,158,11,0.1)', color: colors.textWarning },
  strong: { color: colors.textStrong, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  tab: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.brand },
  tabText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  tabTextOn: { color: colors.textStrong },
  unsaved: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  unsavedText: { color: colors.textSecondary, fontSize: fontSize.sm },
  unsavedActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.md, padding: spacing.lg }
})

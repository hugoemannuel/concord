import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { ServerMember } from '../../api/members'
import { actionErrorMessage } from '../../lib/permissionErrors'
import type { Role } from '../../lib/permissions'
import { createServerRole, reorderServerRoles } from '../../lib/roleActions'
import { moveRoleId, sortRoles } from '../../lib/roleList'
import type { ServerAccess } from '../../lib/serverAccess'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { RoleDot } from './RoleDot'

const NONE: never[] = []

function countByRole(members: ServerMember[]): Record<string, number> {
  const map: Record<string, number> = {}
  for (const m of members) for (const id of m.role_ids ?? []) map[id] = (map[id] ?? 0) + 1
  return map
}

function MoveButton({ icon, label, disabled, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.move, disabled && styles.faded, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={colors.interactiveNormal} />
    </Pressable>
  )
}

interface RowProps {
  role: Role
  count: number
  canUp: boolean
  canDown: boolean
  onOpen: () => void
  onMove: (direction: -1 | 1) => void
}

function RoleRow({ role, count, canUp, canDown, onOpen, onMove }: RowProps) {
  const name = role.name ?? 'Cargo'
  const orderable = !role.is_default && !role.is_system
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={role.is_default ? name : `${name}, ${count} membros`} onPress={onOpen} style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
        <RoleDot color={role.color} />
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {role.is_default ? null : <Text style={styles.count}>{count}</Text>}
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Pressable>
      {orderable ? (
        <View style={styles.moves}>
          <MoveButton icon="chevron-up" label={`Subir ${name}`} disabled={!canUp} onPress={() => onMove(-1)} />
          <MoveButton icon="chevron-down" label={`Descer ${name}`} disabled={!canDown} onPress={() => onMove(1)} />
        </View>
      ) : null}
    </View>
  )
}

/** Cargos: criar, a hierarquia (subir e descer) e tocar num cargo abre o editor. */
export function RolesSection({ serverId, access }: { serverId: string; access: ServerAccess }) {
  const router = useRouter()
  const roles = sortRoles(useServerRolesStore((s) => s.byServer[serverId] ?? NONE))
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const counts = useMemo(() => countByRole(members), [members])
  const [busy, setBusy] = useState(false)
  const orderable = roles.filter((r) => !r.is_default && !r.is_system)
  const openRole = (roleId: string): void => router.push(`/servidor/${serverId}/configuracoes/cargo/${roleId}`)

  const create = async (): Promise<void> => {
    setBusy(true)
    try {
      openRole((await createServerRole(serverId, { name: 'novo cargo' })).id)
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível criar o cargo.'), 'error')
    } finally {
      setBusy(false)
    }
  }
  const neighborOf = (role: Role, direction: -1 | 1): Role | undefined => orderable[orderable.findIndex((r) => r.id === role.id) + direction]
  const canMove = (role: Role, direction: -1 | 1): boolean => {
    const neighbor = neighborOf(role, direction)
    return access.canManage(role) && !!neighbor && access.canManage(neighbor)
  }
  const move = async (role: Role, direction: -1 | 1): Promise<void> => {
    const neighbor = neighborOf(role, direction)
    if (!neighbor) return
    try {
      await reorderServerRoles(serverId, moveRoleId(orderable.map((r) => r.id), role.id, neighbor.id))
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível mudar a ordem.'), 'error')
    }
  }

  return (
    <View style={styles.section}>
      <Button title="Criar cargo" onPress={() => void create()} disabled={busy} />
      <Text style={styles.hint}>Quem está mais acima na lista manda nos de baixo. Você só mexe nos cargos abaixo do seu mais alto.</Text>
      <View style={styles.list}>
        {roles.map((role) => (
          <RoleRow key={role.id} role={role} count={counts[role.id] ?? 0} canUp={canMove(role, -1)} canDown={canMove(role, 1)} onOpen={() => openRole(role.id)} onMove={(d) => void move(role, d)} />
        ))}
        {roles.length === 0 ? <Text style={styles.empty}>Nenhum cargo ainda.</Text> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  open: { flex: 1, minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  count: { color: colors.textFaint, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  moves: { flexDirection: 'row' },
  move: { width: 40, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  faded: { opacity: 0.3 },
  pressed: { backgroundColor: colors.bgAccent },
  empty: { color: colors.textFaint, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.xl }
})

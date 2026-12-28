import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { OwnedServer } from '../../../auth/lib/accountDeletion'
import { useAuthStore } from '../../../auth/store/authStore'
import { getServerDetail, type ServerMember } from '../../../servers/api/members'
import { TransferOwnershipSheet } from '../../../servers/components/moderation/TransferOwnershipSheet'
import { newOwnerCandidates } from '../../lib/newOwner'
import { serverDisplayName } from '../../../servers/lib/serverNames'

type Load = { status: 'loading' | 'error' } | { status: 'ready'; members: ServerMember[] }

/** Os membros do servidor, com o "tentar de novo". */
function useMembers(serverId: string): { load: Load; retry: () => void } {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    getServerDetail(serverId)
      .then(({ members }) => alive && setLoad({ status: 'ready', members }))
      .catch(() => alive && setLoad({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [serverId, attempt])
  const retry = (): void => {
    setLoad({ status: 'loading' })
    setAttempt((n) => n + 1)
  }
  return { load, retry }
}

function Candidates({ members, onPick }: { members: ServerMember[]; onPick: (member: ServerMember) => void }) {
  const meId = useAuthStore((s) => s.user?.id)
  const [query, setQuery] = useState('')
  const shown = newOwnerCandidates(members, meId, query)
  return (
    <>
      <TextInput accessibilityLabel="Buscar membros" placeholder="Buscar membros" placeholderTextColor={colors.textFaint} value={query} onChangeText={setQuery} style={styles.search} />
      <View style={styles.list}>
        {shown.map((m) => {
          const name = serverDisplayName(m, m)
          return (
            <Pressable key={m.user_id} accessibilityRole="button" accessibilityLabel={`Transferir posse para ${name}`} onPress={() => onPick(m)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Avatar name={name} uri={m.avatar_url} size={32} />
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {shown.length === 0 ? <Text style={styles.empty}>Ninguém encontrado.</Text> : null}
    </>
  )
}

/** Escolher para quem passar um servidor sem sair da exclusão da conta; a confirmação é a mesma da aba Membros. */
export function NewOwnerSheet({ server, onClose, onDone }: { server: OwnedServer; onClose: () => void; onDone: () => void }) {
  const { load, retry } = useMembers(server.id)
  const [picked, setPicked] = useState<ServerMember | null>(null)
  if (picked) {
    const target = { serverId: server.id, userId: picked.user_id, name: serverDisplayName(picked, picked) }
    return <TransferOwnershipSheet target={target} onClose={() => setPicked(null)} onDone={onDone} />
  }
  return (
    <ModalSheet title={`Novo dono de ${server.name}`} onClose={onClose}>
      {load.status === 'loading' ? <ActivityIndicator color={colors.textMuted} /> : null}
      {load.status === 'error' ? <LoadFailed text="Não foi possível carregar os membros." onRetry={retry} /> : null}
      {load.status === 'ready' ? <Candidates members={load.members} onPick={setPicked} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  list: { borderRadius: radius.md, backgroundColor: colors.bgInput, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  pressed: { opacity: 0.75 },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})

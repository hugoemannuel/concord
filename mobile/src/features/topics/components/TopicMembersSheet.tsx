import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { PersonRow } from '../../chat/components/PersonRow'
import { usePeople } from '../../chat/hooks/usePeople'
import { nicknamesOf } from '../../servers/lib/serverNames'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { listTopicMembers, type Topic } from '../api/topics'

interface TopicMembersSheetProps {
  topic: Topic
  onOpenProfile?: (userId: string) => void
  onClose: () => void
}

function People({ ids, topic, onOpenProfile, onClose }: TopicMembersSheetProps & { ids: string[] }) {
  const meId = useAuthStore((s) => s.user?.id)
  const members = useServerMembersStore((s) => s.byServer[topic.server_id])
  const nicknames = useMemo(() => nicknamesOf(members), [members])
  const people = usePeople(ids, topic.server_id, nicknames)
  const open = (id: string): void => {
    onClose()
    onOpenProfile?.(id)
  }
  if (people.length === 0) return <Text style={styles.empty}>Ninguém segue este tópico ainda.</Text>
  return (
    <View>
      {people.map((person) => (
        <PersonRow key={person.id} person={person} me={person.id === meId} onPress={onOpenProfile ? () => open(person.id) : undefined} />
      ))}
    </View>
  )
}

/** Quem participa do tópico (os primeiros 100). */
export function TopicMembersSheet(props: TopicMembersSheetProps) {
  const { topic, onClose } = props
  const [ids, setIds] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback((): void => {
    setFailed(false)
    listTopicMembers(topic.id).then(setIds, () => setFailed(true))
  }, [topic.id])
  useEffect(load, [load])
  return (
    <ModalSheet title={`Participantes de ${topic.name}`} onClose={onClose}>
      {failed ? (
        <View style={styles.failed}>
          <Banner message="Não foi possível carregar os participantes." />
          <Button title="Tentar de novo" variant="secondary" onPress={load} />
        </View>
      ) : null}
      {!failed && !ids ? <ActivityIndicator accessibilityLabel="Carregando participantes" color={colors.textMuted} /> : null}
      {ids ? <People {...props} ids={ids} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  failed: { gap: spacing.md },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.lg }
})

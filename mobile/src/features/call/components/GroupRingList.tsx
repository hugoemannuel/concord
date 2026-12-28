import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { ringGroupCall } from '../api/calls'
import type { CallUser } from '../lib/callTypes'
import type { GroupCall } from '../lib/groupCalls'

/** Chama de novo as pessoas escolhidas. */
async function callAgain(callId: string, userIds: string[]): Promise<void> {
  try {
    const { ringing } = await ringGroupCall(callId, userIds)
    if (ringing.length === 0) showToast('Não dá para chamar agora.')
  } catch (err) {
    showToast(err instanceof ApiError && err.status === 429 ? err.message : 'Não foi possível chamar.', 'error')
  }
}

/** Uma pessoa que não entrou: chamar, ou o aviso de que já está tocando para ela. */
function GroupRingRow({ person, call }: { person: CallUser; call: GroupCall }) {
  const [calling, setCalling] = useState(false)
  const name = friendName(person, friendNicknames())
  const ring = (): void => {
    setCalling(true)
    void callAgain(call.callId, [person.id]).finally(() => setCalling(false))
  }
  return (
    <View style={styles.row}>
      <Avatar name={name} uri={person.avatar_url} size={36} decorationUrl={person.avatar_decoration_url} />
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      {call.ringing.includes(person.id) ? (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          Chamando…
        </Text>
      ) : (
        <Button title="Chamar" label={`Chamar ${name}`} variant="secondary" loading={calling} onPress={ring} />
      )}
    </View>
  )
}

/** Quem é do grupo e não está na chamada. */
export function GroupRingList({ people, call }: { people: CallUser[]; call: GroupCall }) {
  const waiting = people.filter((p) => !call.ringing.includes(p.id)).map((p) => p.id)
  if (people.length === 0) return <Text style={styles.note}>Todo mundo do grupo já está na chamada.</Text>
  return (
    <View style={styles.list}>
      {people.map((p) => (
        <GroupRingRow key={p.id} person={p} call={call} />
      ))}
      {waiting.length > 1 ? <Button title="Chamar todos" onPress={() => void callAgain(call.callId, waiting)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  note: { color: colors.textMuted, fontSize: fontSize.sm }
})

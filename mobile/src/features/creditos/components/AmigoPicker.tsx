import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Input } from '../../../shared/ui/Input'
import { TextLink } from '../../../shared/ui/TextLink'
import { sortByName } from '../../friends/lib/friendLists'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { filterFriends } from '../lib/buscaAmigo'
import { friendName, type PickedFriend } from '../lib/presente'
import { passo } from './passos'

interface Props {
  selected: PickedFriend | null
  onPick: (friend: PickedFriend | null) => void
}

/** Escolhido o amigo: o nome e "Trocar". */
function Picked({ selected, avatar, onChange }: { selected: PickedFriend; avatar?: string | null; onChange: () => void }) {
  return (
    <View style={styles.row}>
      <Avatar name={selected.name} uri={avatar} size={32} />
      <Text numberOfLines={1} style={styles.name}>
        {selected.name}
      </Text>
      <TextLink title="Trocar" onPress={onChange} />
    </View>
  )
}

/** "Escolha um amigo": busca pelo nome e a lista. */
export function AmigoPicker({ selected, onPick }: Props) {
  const friends = useFriendsStore((s) => s.friends)
  const [query, setQuery] = useState('')

  // Quem abre as Configurações direto pode não ter a lista carregada ainda.
  useEffect(() => {
    const s = useFriendsStore.getState()
    if (s.status === 'idle') void s.load()
  }, [])

  if (selected) return <Picked selected={selected} avatar={friends.find((f) => f.id === selected.id)?.avatar_url} onChange={() => onPick(null)} />
  const list = filterFriends(sortByName(friends), query)
  return (
    <View style={passo.step}>
      <Input label="Escolha um amigo" placeholder="Buscar" value={query} onChangeText={setQuery} autoCapitalize="none" />
      {list.length === 0 ? <Text style={passo.muted}>Nenhum amigo encontrado.</Text> : null}
      <View>
        {list.map((f) => (
          <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={friendName(f)} onPress={() => onPick({ id: f.id, name: friendName(f) })} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Avatar name={friendName(f)} uri={f.avatar_url} size={32} />
            <Text numberOfLines={1} style={styles.name}>
              {friendName(f)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH + spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md, paddingHorizontal: spacing.sm },
  pressed: { backgroundColor: colors.bgAccent },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' }
})

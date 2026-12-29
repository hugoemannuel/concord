import { Ionicons } from '@expo/vector-icons'
import { FlatList, Pressable, StyleSheet } from 'react-native'
import { colors, MIN_TOUCH, radius, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { PickerServer } from '../lib/pickerSections'

/** Um atalho do trilho: um servidor, ou um ícone (usados com frequência, emojis padrão, pacote do app). */
export type PickerRailEntry = { section: string; label: string } & ({ server: PickerServer } | { icon: keyof typeof Ionicons.glyphMap })

function RailIcon({ entry, active }: { entry: PickerRailEntry; active: boolean }) {
  if ('server' in entry) return <Avatar name={entry.server.name} uri={entry.server.icon_url} size={28} square />
  return <Ionicons name={entry.icon} size={24} color={active ? colors.textStrong : colors.interactiveNormal} />
}

/** Trilho do seletor: um toque leva à seção do servidor. Deitado, em cima da lista (no desktop fica em pé, ao lado). */
export function PickerRail({ entries, active, onJump }: { entries: PickerRailEntry[]; active: string | undefined; onJump: (section: string) => void }) {
  return (
    <FlatList
      horizontal
      data={entries}
      extraData={active}
      keyExtractor={(entry) => entry.section}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel="Ir para a seção"
      style={styles.rail}
      renderItem={({ item }) => {
        const on = item.section === active
        return (
          <Pressable accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: on }} onPress={() => onJump(item.section)} style={[styles.item, on && styles.on]}>
            <RailIcon entry={item} active={on} />
          </Pressable>
        )
      }}
    />
  )
}

const styles = StyleSheet.create({
  rail: { flexGrow: 0, height: MIN_TOUCH },
  item: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  on: { backgroundColor: veil(0.1) }
})

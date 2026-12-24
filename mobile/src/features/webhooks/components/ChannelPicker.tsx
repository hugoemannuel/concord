import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Channel } from '../../servers/api/channels'
import { OptionList } from '../../servers/components/editor/OptionList'

interface ChannelPickerProps {
  channels: Channel[]
  value: string
  onChange: (channelId: string) => void
}

/** Em qual canal o webhook escreve: a caixa abre a lista numa folha. */
export function ChannelPicker({ channels, value, onChange }: ChannelPickerProps) {
  const [open, setOpen] = useState(false)
  const name = channels.find((c) => c.id === value)?.name
  const shown = name ? `#${name}` : 'Escolha um canal'
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Canal</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Canal: ${shown}`} onPress={() => setOpen(true)} style={styles.box}>
        <Text numberOfLines={1} style={styles.value}>
          {shown}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <ModalSheet title="Canal" onClose={() => setOpen(false)}>
          <OptionList
            label="Canal"
            options={channels.map((c) => ({ value: c.id, label: `#${c.name}` }))}
            value={value}
            onChange={(id) => {
              onChange(id)
              setOpen(false)
            }}
          />
        </ModalSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  box: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  value: { flex: 1, color: colors.textNormal, fontSize: fontSize.md }
})

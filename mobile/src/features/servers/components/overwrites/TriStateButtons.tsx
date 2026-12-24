import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, radius, veil } from '../../../../shared/theme/tokens'
import type { TriState } from '../../lib/channelPermissions'

const STATES: { id: TriState; label: string; icon: keyof typeof Ionicons.glyphMap; active: string }[] = [
  { id: 'deny', label: 'Negar', icon: 'close', active: colors.redStrong },
  { id: 'inherit', label: 'Herdar do servidor', icon: 'remove', active: veil(0.25) },
  { id: 'allow', label: 'Permitir', icon: 'checkmark', active: colors.greenStrong }
]

/** Negar / herdar / permitir uma permissão, lado a lado (o PermissionTriState do desktop). */
export function TriStateButtons({ label, state, disabled, onChange }: { label: string; state: TriState; disabled: boolean; onChange: (state: TriState) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {STATES.map((s) => {
        const on = state === s.id
        return (
          <Pressable
            key={s.id}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${s.label}`}
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(s.id)}
            style={[styles.button, on && { backgroundColor: s.active }]}
          >
            <Ionicons name={s.icon} size={18} color={on ? (s.id === 'inherit' ? colors.textStrong : colors.white) : colors.interactiveNormal} />
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, overflow: 'hidden' },
  button: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }
})

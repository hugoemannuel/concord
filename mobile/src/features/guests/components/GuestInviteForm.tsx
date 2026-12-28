import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { InviteChoices } from '../hooks/useGuestInvites'
import { DURATION_OPTIONS, GUEST_COPY, type GuestDuration } from '../lib/guestCopy'

function Durations({ value, onChange }: { value: GuestDuration; onChange: (value: GuestDuration) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={GUEST_COPY.durationLabel} style={styles.durations}>
      {DURATION_OPTIONS.map((option) => {
        const checked = option.value === value
        return (
          <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked }} onPress={() => onChange(option.value)} style={[styles.duration, checked && styles.checked]}>
            <Text style={[styles.durationText, checked && styles.checkedText]}>{option.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Duração e o que o visitante pode, e o botão de gerar. */
export function GuestInviteForm({ creating, onCreate }: { creating: boolean; onCreate: (choices: InviteChoices) => Promise<void> }) {
  const [duration, setDuration] = useState<GuestDuration>('2h')
  const [canSpeak, setCanSpeak] = useState(true)
  const [canStream, setCanStream] = useState(false)
  return (
    <View style={styles.form}>
      <Text style={styles.label}>{GUEST_COPY.durationLabel}</Text>
      <Durations value={duration} onChange={setDuration} />
      <Text style={styles.label}>{GUEST_COPY.permsLabel}</Text>
      <SwitchRow title={GUEST_COPY.canSpeak} value={canSpeak} onChange={setCanSpeak} />
      <SwitchRow title={GUEST_COPY.canStream} value={canStream} onChange={setCanStream} />
      <Button title={creating ? GUEST_COPY.generating : GUEST_COPY.generate} disabled={creating} onPress={() => void onCreate({ duration, can_speak: canSpeak, can_stream: canStream })} />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  durations: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  duration: { flexGrow: 1, flexBasis: '45%', minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  checked: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  durationText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  checkedText: { color: colors.textStrong }
})

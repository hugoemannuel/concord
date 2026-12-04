import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useCastigoForm } from '../hooks/useCastigoForm'
import type { CastigoTarget } from '../hooks/useCastigoTarget'
import { DURATIONS, EFFECT_KEYS, hasAnyEffect } from '../lib/castigo'
import { CASTIGO_COPY, durationLabel } from '../lib/castigoCopy'

function directHintOf(showDirect: boolean, picked: boolean, canDirect: boolean): string | null {
  if (!showDirect) return CASTIGO_COPY.noPowerHint
  return picked && !canDirect ? CASTIGO_COPY.missingPowerHint : null
}

/** "Castigo para Fulano": o que tirar, por quanto tempo, e castigar agora ou abrir votação (o CastigoModal do desktop). */
export function CastigoSheet({ target, onClose }: { target: CastigoTarget; onClose: () => void }) {
  const form = useCastigoForm(target, onClose)
  const picked = hasAnyEffect(form.effects)
  const directHint = directHintOf(form.showDirect, picked, form.canDirect)
  return (
    <ModalSheet title={CASTIGO_COPY.modalTitle(target.name)} onClose={form.busy ? undefined : onClose}>
      <View style={styles.form}>
        <Text style={styles.intro}>{CASTIGO_COPY.modalIntro}</Text>
        <View style={styles.group}>
          <Text style={styles.label}>{CASTIGO_COPY.effectsLabel}</Text>
          {EFFECT_KEYS.map((key) => (
            <SwitchRow key={key} title={CASTIGO_COPY.effect[key]} value={form.effects[key]} onChange={() => form.toggle(key)} />
          ))}
          {picked ? null : <Text style={styles.warning}>{CASTIGO_COPY.pickEffect}</Text>}
        </View>
        <View style={styles.group}>
          <Text style={styles.label}>{CASTIGO_COPY.durationLabel}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={CASTIGO_COPY.durationLabel} style={styles.chips}>
            {DURATIONS.map((d) => (
              <Pressable key={d} accessibilityRole="radio" accessibilityLabel={durationLabel(d)} accessibilityState={{ checked: form.duration === d }} onPress={() => form.setDuration(d)} style={[styles.chip, form.duration === d && styles.chipOn]}>
                <Text style={[styles.chipText, form.duration === d && styles.chipTextOn]}>{durationLabel(d)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {form.canVote ? (
          <View style={styles.group}>
            <Button title={CASTIGO_COPY.startVote} onPress={() => void form.startVote()} disabled={!picked || form.busy} />
            <Text style={styles.hint}>{CASTIGO_COPY.voteHint}</Text>
          </View>
        ) : null}
        {form.showDirect ? <Button title={CASTIGO_COPY.applyNow} variant="danger" onPress={() => void form.applyNow()} disabled={!form.canDirect || form.busy} /> : null}
        {directHint ? <Text style={styles.hint}>{directHint}</Text> : null}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  group: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  warning: { color: colors.textWarning, fontSize: fontSize.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  chipOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm },
  chipTextOn: { color: colors.textStrong, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})

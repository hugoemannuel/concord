import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { reportPlugin, type PluginReportReason } from '../api/review'
import { useAction } from '../hooks/useAction'
import { REPORT_REASONS } from '../lib/reportReasons'

function ReasonRow({ label, checked, onSelect }: { label: string; checked: boolean; onSelect: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onSelect} style={({ pressed }) => [styles.reason, pressed && styles.pressed]}>
      <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={22} color={checked ? colors.textBrand : colors.interactiveNormal} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  )
}

/** Denunciar um plugin ao time da Salinha. */
export function ReportPluginSheet({ plugin, onClose }: { plugin: { id: string; name: string }; onClose: () => void }) {
  const [reason, setReason] = useState<PluginReportReason>('golpe')
  const [details, setDetails] = useState('')
  const { busy, run } = useAction()
  const send = () =>
    run(async () => {
      await reportPlugin(plugin.id, reason, details)
      showToast('Denúncia enviada. O time da Salinha vai olhar.')
      onClose()
    })
  return (
    <ModalSheet title={`Denunciar ${plugin.name}`} onClose={busy ? undefined : onClose}>
      <View accessibilityRole="radiogroup" accessibilityLabel="O que há de errado?" style={styles.reasons}>
        <Text style={styles.question}>O que há de errado?</Text>
        {REPORT_REASONS.map((r) => (
          <ReasonRow key={r.id} label={r.label} checked={reason === r.id} onSelect={() => setReason(r.id)} />
        ))}
      </View>
      <Input label="Detalhes (se quiser)" value={details} onChangeText={setDetails} maxLength={500} multiline />
      <Button title="Denunciar" variant="danger" loading={busy} onPress={send} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  reasons: { gap: spacing.xs },
  question: { color: colors.textSecondary, fontSize: fontSize.sm },
  reason: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.75 },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm }
})

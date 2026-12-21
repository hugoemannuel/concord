import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { AgeGateState } from '../api/ageGate'
import { gateReason } from '../lib/ageGate'
import { useAgeGateStore } from '../store/ageGateStore'

function statusText(state: AgeGateState | null): string {
  if (!state) return 'Não foi possível carregar.'
  if (state.status === 'confirmed') {
    return 'Você confirmou que tem 18 anos ou mais. Desfeito, os canais 18+ voltam a pedir a confirmação, e você sai da voz se estiver em um deles.'
  }
  if (state.status === 'none') return 'Você ainda não confirmou. O aviso aparece quando você abre um canal 18+.'
  return gateReason(state)
}

/** "Canais 18+" em Configurações › Privacidade e segurança: desfazer a confirmação de idade. */
export function AgeGateSettings() {
  const state = useAgeGateStore((s) => s.state)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void useAgeGateStore.getState().load()
  }, [])

  const undo = async (): Promise<void> => {
    setSaving(true)
    try {
      await useAgeGateStore.getState().undo()
      showToast('Confirmação desfeita.')
    } catch {
      showToast('Não foi possível salvar.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Confirmação de idade</Text>
      <Text style={styles.text}>{statusText(state)}</Text>
      {state?.status === 'confirmed' ? <Button title="Desfazer" variant="secondary" onPress={() => void undo()} disabled={saving} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  title: { color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  text: { color: colors.textMuted, fontSize: fontSize.xs }
})

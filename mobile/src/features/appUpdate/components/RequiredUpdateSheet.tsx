import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { UpdateStatus } from '../store/appUpdateStore'

/** Bloqueia o app (sem X, sem Voltar, sem tocar fora) até atualizar, como no desktop (ADR 0158). */
export function RequiredUpdateSheet({ status, onUpdate }: { status: UpdateStatus; onUpdate: () => void }) {
  return (
    <ModalSheet title="Atualização obrigatória">
      <Text style={styles.text}>Sua versão da Salinha não funciona mais com o servidor. Atualize para continuar.</Text>
      {status === 'failed' ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Não deu para baixar a atualização. Confira a internet e tente de novo.
        </Text>
      ) : null}
      {status === 'downloading' ? (
        <View accessibilityRole="progressbar" accessibilityLiveRegion="polite" style={styles.progress}>
          <ActivityIndicator size="small" color={colors.textNormal} />
          <Text style={styles.text}>Baixando a versão nova…</Text>
        </View>
      ) : (
        <Button title="Atualizar agora" onPress={onUpdate} />
      )}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.md },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }
})

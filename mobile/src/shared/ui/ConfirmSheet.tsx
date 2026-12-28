import { useState, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Banner } from './Banner'
import { Button } from './Button'
import { ModalSheet } from './ModalSheet'

interface ConfirmSheetProps {
  title: string
  confirmLabel: string
  children: ReactNode
  /** Vermelho para o que desfaz algo (o padrão); "primary" para o resto. */
  tone?: 'danger' | 'primary'
  /** Roda ao confirmar; a folha fecha quando termina e, se falhar, continua aberta com o aviso. */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/** Confirmação de uma ação que já salva (o ConfirmModal do desktop). */
export function ConfirmSheet({ title, confirmLabel, children, tone = 'danger', onConfirm, onClose }: ConfirmSheetProps) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function confirm(): Promise<void> {
    setBusy(true)
    setFailed(false)
    try {
      await onConfirm()
      onClose()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <ModalSheet title={title} onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>{children}</Text>
      {failed ? <Banner message="Não foi possível concluir. Tente de novo." /> : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
        <Button title={busy ? 'Aguarde…' : confirmLabel} variant={tone} onPress={() => void confirm()} disabled={busy} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.md },
  // Com letra grande os dois não cabem lado a lado: um vai para baixo do outro.
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})

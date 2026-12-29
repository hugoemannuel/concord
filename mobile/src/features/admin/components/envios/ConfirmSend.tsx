import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { confirmMatches, REPEAT_WINDOW_MINUTES, type ComunicadoDraft } from '../../lib/envios/comunicado'
import type { PendingSend } from '../../lib/envios/comunicadoTab'

interface SheetProps {
  title: string
  confirmLabel: string
  /** O texto que vai sair. */
  preview?: string
  /** Pede para digitar este número antes de liberar (todas as contas). */
  typeToConfirm?: number
  danger?: boolean
  children: ReactNode
  onConfirm: () => void
  onCancel: () => void
}

/** A confirmação antes de mandar: não dá para apagar a DM de ninguém depois. */
function Sheet({ title, confirmLabel, preview, typeToConfirm, danger = false, children, onConfirm, onCancel }: SheetProps) {
  const [typed, setTyped] = useState('')
  const locked = typeToConfirm !== undefined && !confirmMatches(typed, typeToConfirm)
  return (
    <ModalSheet title={title} onClose={onCancel}>
      {preview ? (
        <ScrollView nestedScrollEnabled style={styles.preview}>
          <Text style={styles.text}>{preview.trim()}</Text>
        </ScrollView>
      ) : null}
      <Text style={styles.text}>{children}</Text>
      {typeToConfirm === undefined ? null : <Input label={`Para confirmar, digite ${typeToConfirm}`} keyboardType="number-pad" value={typed} onChangeText={setTyped} />}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onCancel} />
        <Button title={confirmLabel} variant={danger ? 'danger' : 'primary'} disabled={locked} onPress={onConfirm} />
      </View>
    </ModalSheet>
  )
}

interface ConfirmSendProps {
  pending: PendingSend
  draft: ComunicadoDraft
  accounts: number
  onConfirm: () => void
  onCancel: () => void
}

/** Todas as contas (digitando o número), a lista ou o repetido que o servidor pediu para confirmar. */
export function ConfirmSend({ pending, draft, accounts, ...actions }: ConfirmSendProps) {
  if (pending === 'repeat') {
    return (
      <Sheet title="Mandar de novo para todas as contas?" confirmLabel="Mandar de novo" danger {...actions}>
        Esse mesmo texto já foi para todas as contas há menos de {REPEAT_WINDOW_MINUTES} minutos. Quem já recebeu vai receber de novo.
      </Sheet>
    )
  }
  if (pending === 'all') {
    return (
      <Sheet title="Mandar para todas as contas?" confirmLabel={`Mandar para ${accounts} contas`} preview={draft.text} typeToConfirm={accounts} danger {...actions}>
        Vai para a DM de {accounts} contas, com notificação, em nome do Salinha Bot. Depois de enviado, não dá para apagar.
      </Sheet>
    )
  }
  const names = draft.picked.map((a) => a.display_name || a.username).join(', ')
  return (
    <Sheet title={draft.picked.length === 1 ? 'Mandar para 1 pessoa?' : `Mandar para ${draft.picked.length} pessoas?`} confirmLabel="Mandar" preview={draft.text} {...actions}>
      Vai para a DM de {names}, com notificação.
    </Sheet>
  )
}

const styles = StyleSheet.create({
  preview: { maxHeight: 160, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})

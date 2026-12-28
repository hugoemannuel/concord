import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { SelectField } from '../../../shared/ui/SelectField'
import type { Permission } from '../../oauth/api/authorization'
import { PermissionPicker } from '../../oauth/components/PermissionPicker'
import { EMPTY_DRAFT, EXPIRY_OPTIONS, hasTokenErrors, tokenDraftErrors, type TokenDraft } from '../lib/tokenDraft'

const EXPIRY = EXPIRY_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))

interface TokenFormProps {
  permissions: Permission[]
  /** Devolve a frase do erro, ou null se criou. */
  onCreate: (draft: TokenDraft) => Promise<string | null>
  onCancel: () => void
}

/** Criar um token: nome, permissões e validade. */
export function TokenForm({ permissions, onCreate, onCancel }: TokenFormProps) {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const errors = tokenDraftErrors(draft)

  const toggle = (id: string): void => setDraft((d) => ({ ...d, scopes: d.scopes.includes(id) ? d.scopes.filter((s) => s !== id) : [...d.scopes, id] }))

  const submit = async (): Promise<void> => {
    setTried(true)
    if (hasTokenErrors(errors)) return
    setBusy(true)
    setFailure(await onCreate(draft))
    setBusy(false)
  }

  return (
    <View style={styles.form}>
      <Input label="Nome" placeholder="Ex.: backup do computador…" autoComplete="off" value={draft.name} error={tried ? errors.name : null} onChangeText={(name) => setDraft((d) => ({ ...d, name }))} />
      <PermissionPicker title="O que ele vai poder fazer" permissions={permissions} granted={draft.scopes} disabled={busy} emptyHint={tried ? 'Marque pelo menos uma permissão.' : ''} onToggle={toggle} />
      <View style={styles.expiry}>
        <SelectField label="Validade" options={EXPIRY} value={String(draft.expiresInDays)} onChange={(days) => setDraft((d) => ({ ...d, expiresInDays: Number(days) }))} />
        {draft.expiresInDays === 0 ? <Text style={styles.warning}>Um token sem validade vale até você apagar. Prefira um prazo.</Text> : null}
      </View>
      {failure ? (
        <Text accessibilityRole="alert" style={styles.danger}>
          {failure}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onCancel} />
        <Button title="Criar token" loading={busy} onPress={() => void submit()} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  expiry: { gap: spacing.sm },
  warning: { color: colors.textWarning, fontSize: fontSize.sm },
  danger: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})

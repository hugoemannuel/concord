import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { SelectField } from '../../../shared/ui/SelectField'
import { CheckRow } from '../../bots/components/CheckRow'
import type { Permission } from '../api/tokens'
import { EMPTY_DRAFT, EXPIRY_OPTIONS, hasTokenErrors, tokenDraftErrors, type TokenDraft } from '../lib/tokenDraft'

const EXPIRY = EXPIRY_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))

/** Quanto tempo o token vale. */
function ExpirySelect({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  return (
    <View style={styles.group}>
      <SelectField label="Validade" options={EXPIRY} value={String(value)} onChange={(days) => onChange(Number(days))} />
      {value === 0 ? <Text style={styles.warning}>Um token sem validade vale até você apagar. Prefira um prazo.</Text> : null}
    </View>
  )
}

interface TokenFormProps {
  permissions: Permission[]
  /** Devolve a frase do erro, ou null se criou. */
  onCreate: (draft: TokenDraft) => Promise<string | null>
  onCancel: () => void
}

/** Criar um token: nome, permissões e validade. */
export function TokenForm({ permissions, onCreate, onCancel }: TokenFormProps) {
  const [draft, setDraft] = useState<TokenDraft>(EMPTY_DRAFT)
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
      <View style={styles.group}>
        <Text accessibilityRole="header" style={styles.title}>
          O que ele vai poder fazer
        </Text>
        {permissions.map(({ id, summary }) => (
          <CheckRow key={id} label={summary} checked={draft.scopes.includes(id)} onToggle={() => toggle(id)} />
        ))}
        {tried && errors.scopes ? (
          <Text accessibilityRole="alert" style={styles.warning}>
            {errors.scopes}
          </Text>
        ) : null}
      </View>
      <ExpirySelect value={draft.expiresInDays} onChange={(expiresInDays) => setDraft((d) => ({ ...d, expiresInDays }))} />
      {failure ? (
        <Text accessibilityRole="alert" style={styles.failure}>
          {failure}
        </Text>
      ) : null}
      <Button title="Criar token" loading={busy} onPress={() => void submit()} />
      <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onCancel} />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  group: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  warning: { color: colors.textWarning, fontSize: fontSize.sm },
  failure: { color: colors.textDanger, fontSize: fontSize.sm }
})

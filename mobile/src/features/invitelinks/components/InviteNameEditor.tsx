import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { inviteLink } from '../../servers/lib/inviteLink'
import type { InviteName } from '../api/inviteLinks'
import { useInviteNameForm, type InviteNameForm } from '../hooks/useInviteName'
import { MAX_INVITE_NAME, type NameStatus } from '../lib/inviteName'
import { LinkField } from './LinkField'

const TONE: Record<NameStatus['tone'], string> = { muted: colors.textMuted, success: colors.textPositive, danger: colors.textDanger }

/** "app-salinha.bhrx.com.br/convite/", sem o https: cabe no celular. */
const LINK_PREFIX = inviteLink('').replace(/^https?:\/\//, '')

type Asking = 'save' | 'remove'

function LoseNameConfirm({ asking, current, form, onClose }: { asking: Asking; current: string; form: InviteNameForm; onClose: () => void }) {
  const saving = asking === 'save'
  return (
    <ConfirmSheet title={saving ? 'Trocar o link próprio?' : 'Tirar o link próprio?'} confirmLabel={saving ? 'Trocar link' : 'Tirar link'} onConfirm={saving ? form.save : form.remove} onClose={onClose}>
      O link /convite/{current} para de funcionar na hora, e qualquer outro servidor pode ficar com esse nome. Quem já está no servidor continua nele.
    </ConfirmSheet>
  )
}

/** Escolher, trocar e tirar o link próprio do servidor (Gerenciar servidor). */
export function InviteNameEditor({ serverId, saved, onSaved }: { serverId: string; saved: InviteName; onSaved: (name: InviteName) => void }) {
  const form = useInviteNameForm(serverId, saved, onSaved)
  const [asking, setAsking] = useState<Asking | null>(null)
  const submit = (): void => {
    if (!form.status.canSave) return
    if (saved.name) setAsking('save')
    else void form.save()
  }
  return (
    <View style={styles.form}>
      {saved.name ? <LinkField label="Link próprio do servidor" link={inviteLink(saved.name)} /> : null}
      <View style={styles.field}>
        <Input label="Nome do link" value={form.draft} placeholder="nome-do-servidor" autoComplete="off" autoCapitalize="none" autoCorrect={false} maxLength={MAX_INVITE_NAME * 2} onChangeText={form.type} onSubmitEditing={submit} />
        <Text style={styles.prefix}>
          {LINK_PREFIX}
          {form.name}
        </Text>
        <Text accessibilityLiveRegion="polite" style={[styles.status, { color: TONE[form.status.tone] }]}>
          {form.status.text}
        </Text>
      </View>
      <Button title="Salvar link" variant="contrast" disabled={!form.status.canSave} loading={form.busy} onPress={submit} />
      {saved.name ? <Button title="Tirar link próprio" variant="secondary" disabled={form.busy} onPress={() => setAsking('remove')} /> : null}
      {asking ? <LoseNameConfirm asking={asking} current={saved.name} form={form} onClose={() => setAsking(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  field: { gap: spacing.xs },
  prefix: { color: colors.textMuted, fontFamily: 'monospace', fontSize: fontSize.xs },
  status: { minHeight: 20, fontSize: fontSize.sm }
})

import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { banMember, kickMember } from '../../servers/api/servers'
import type { ModerationTarget } from '../../servers/components/moderation/moderationTarget'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { reportConduct, type ConductAction } from '../api/conduta'
import { conductErrorMessage, emptyDraft, validateDraft, type ConductDraft } from '../lib/conductForm'
import { moderate } from '../lib/moderate'
import { ConductReasonForm } from './ConductReasonForm'

const TEXT = {
  ban: { title: 'Banir', busy: 'Banindo…', done: 'foi banido(a) do servidor.', fail: 'Não foi possível banir.' },
  kick: { title: 'Expulsar', busy: 'Expulsando…', done: 'foi expulso(a) do servidor.', fail: 'Não foi possível expulsar.' }
} as const

function Intro({ action, name }: { action: ConductAction; name: string }) {
  if (action === 'kick') {
    return (
      <Text style={styles.text}>
        <Text style={styles.strong}>{name}</Text> sai do servidor, mas pode voltar com um novo convite. Para impedir que volte, use <Text style={styles.strong}>Banir</Text>.
      </Text>
    )
  }
  return (
    <Text style={styles.text}>
      <Text style={styles.strong}>{name}</Text> sai do servidor e não consegue voltar, nem por convite nem pelo código, até ser desbanido(a) em Configurações do servidor › Banimentos.
    </Text>
  )
}

/** Banir ou expulsar com o motivo: Má conduta (registro com provas) ou Outro motivo (o ModerateModal do desktop). */
export function ModerateSheet({ action, target, onClose }: { action: ConductAction; target: ModerationTarget; onClose: () => void }) {
  const [draft, setDraft] = useState<ConductDraft>(emptyDraft)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const text = TEXT[action]
  const submit = async (): Promise<void> => {
    const check = validateDraft(draft)
    if (!check.ok) return setError(check.error)
    setBusy(true)
    const { removeMember } = useServerMembersStore.getState()
    try {
      await moderate(action, target, draft, { ban: banMember, kick: kickMember, report: reportConduct, removeMember })
      // As rotas sem registro só falam com o servidor: quem saiu some da lista aqui.
      removeMember(target.serverId, target.userId)
      showToast(`${target.name} ${text.done}`)
      onClose()
    } catch (err) {
      setBusy(false)
      setError(conductErrorMessage(err, text.fail))
    }
  }
  return (
    <ModalSheet title={`${text.title} ${target.name}`} onClose={busy ? undefined : onClose}>
      <Intro action={action} name={target.name} />
      <ConductReasonForm draft={draft} onChange={setDraft} otherReason={action === 'ban'} error={error} onError={setError} disabled={busy} />
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
        <Button title={busy ? text.busy : text.title} variant="danger" onPress={() => void submit()} disabled={busy || draft.kind === null} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { fontWeight: '700', color: colors.textStrong },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})

import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { SelectField } from '../../../../shared/ui/SelectField'
import { TextAreaField } from '../../../team/components/kit/Fields'
import { Loading } from '../../../team/components/kit/LoadPane'
import { banAccount, type OwnedServer, type ServerAction } from '../../api/moderacao'
import { useReportCase } from '../../hooks/useReportCase'
import { banError, banInput, choiceOf, membersLabel, serversToDelete, withChoice, type BanDraft } from '../../lib/banForm'
import { DEFAULT_REASON, MAX_REASON } from '../../lib/rules'
import { ActionSheet, type ActionFormProps } from './ActionSheet'

const actionsFor = (server: OwnedServer): { value: ServerAction; label: string }[] => [
  { value: 'manter', label: 'Manter como está' },
  ...(server.candidates.length > 0 ? [{ value: 'passar' as const, label: 'Passar para outro membro' }] : []),
  { value: 'apagar', label: 'Apagar o servidor' }
]

interface DraftProps {
  draft: BanDraft
  onChange: (draft: BanDraft) => void
}

function ServerRow({ server, draft, onChange }: DraftProps & { server: OwnedServer }) {
  const choice = choiceOf(draft, server.id)
  return (
    <View style={styles.server}>
      <SelectField label={server.name} value={choice.action} options={actionsFor(server)} onChange={(action) => onChange(withChoice(draft, server.id, { action: action as ServerAction }))} />
      <Text style={styles.muted}>{membersLabel(server.members)}</Text>
      {choice.action === 'passar' ? (
        <SelectField
          label="Novo dono"
          value={choice.owner || null}
          placeholder="Escolha um membro"
          options={server.candidates.map((c) => ({ value: c.id, label: c.admin ? `${c.name} (administra o servidor)` : c.name }))}
          onChange={(owner) => onChange(withChoice(draft, server.id, { owner }))}
        />
      ) : null}
    </View>
  )
}

/** A marca de que leu o que some de vez: sem ela o banimento não vai. */
function DeleteConfirm({ gone, draft, onChange }: DraftProps & { gone: OwnedServer[] }) {
  const text = `Apagar de vez: ${gone.map((s) => s.name).join(', ')}. Canais e mensagens somem para todos e não voltam.`
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={text}
      accessibilityState={{ checked: draft.confirmed }}
      onPress={() => onChange({ ...draft, confirmed: !draft.confirmed })}
      style={styles.confirm}
    >
      <Ionicons name={draft.confirmed ? 'checkbox' : 'square-outline'} size={22} color={colors.textDanger} />
      <Text style={styles.confirmText}>{text}</Text>
    </Pressable>
  )
}

function ServersField({ servers, draft, onChange }: DraftProps & { servers: OwnedServer[] }) {
  if (servers.length === 0) return null
  const gone = serversToDelete(draft, servers)
  return (
    <View style={styles.servers}>
      <Text style={styles.legend}>Servidores que a pessoa criou</Text>
      {servers.map((s) => (
        <ServerRow key={s.id} server={s} draft={draft} onChange={onChange} />
      ))}
      {gone.length > 0 ? <DeleteConfirm gone={gone} draft={draft} onChange={onChange} /> : null}
    </View>
  )
}

/** Banir pede a lista de servidores: sem ela, não dá para decidir o destino. */
export function BanForm(form: ActionFormProps) {
  const { report, run } = form
  const { data, failed } = useReportCase(report, true)
  const [draft, setDraft] = useState<BanDraft>({ reason: DEFAULT_REASON, choices: {}, confirmed: false })
  const [error, setError] = useState<string | null>(null)
  const servers = data?.servers ?? []

  const change = (next: BanDraft): void => {
    setDraft(next)
    setError(null)
  }

  const submit = (): void => {
    const problem = banError(draft, servers)
    setError(problem)
    if (!problem) run(() => banAccount(report.id, banInput(draft, servers)), 'Conta banida.')
  }

  return (
    <ActionSheet
      form={form}
      title="Banir da Salinha"
      hint="Sem data para voltar. Ela sai de todos os aparelhos, o perfil some para os outros e o e-mail não cria conta nova. Se o e-mail estiver confirmado, ela recebe um e-mail com o motivo. O time pode reativar a conta, mas servidor apagado não volta e servidor passado fica com o novo dono."
      submit="Banir conta"
      danger
      disabled={!data}
      error={failed ? 'Não foi possível carregar os servidores da pessoa. Feche e tente de novo.' : error}
      onSubmit={submit}
    >
      <TextAreaField label="Motivo que a pessoa vai ler" value={draft.reason} max={MAX_REASON} onChange={(reason) => change({ ...draft, reason })} />
      {!data && !failed ? <Loading /> : <ServersField servers={servers} draft={draft} onChange={change} />}
    </ActionSheet>
  )
}

const styles = StyleSheet.create({
  servers: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal },
  legend: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  server: { gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  confirm: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.sm },
  confirmText: { flex: 1, color: colors.textDanger, fontSize: fontSize.sm }
})

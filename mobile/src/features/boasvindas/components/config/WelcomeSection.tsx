import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SettingsBlock } from '../../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { UnsavedBar } from '../../../../shared/ui/UnsavedBar'
import type { Channel } from '../../../servers/api/channels'
import { Perm, type Role } from '../../../servers/lib/permissions'
import type { ServerAccess } from '../../../servers/lib/serverAccess'
import { useServerRolesStore } from '../../../servers/store/serverRolesStore'
import { useServersStore } from '../../../servers/store/serversStore'
import type { RoleProblem } from '../../api/boasVindas'
import { useWelcomeConfig } from '../../hooks/useWelcomeConfig'
import { draftProblem, mustAskAgain, offerableRoles, toDraft, type WelcomeDraft } from '../../lib/draft'
import { LIMITS } from '../../lib/limits'
import { ChipSelect, type ChipItem } from './editorParts'
import { QuestionsEditor, type RoleChoices } from './QuestionsEditor'
import { RulesEditor } from './RulesEditor'
import { WelcomePreview } from './WelcomePreview'

const NO_CHANNELS: Channel[] = []
const NO_ROLES: Role[] = []

/** Os canais sugeridos, na ordem do dono. */
const pickChannels = (channels: Channel[], ids: string[]): Channel[] => ids.flatMap((id) => channels.filter((c) => c.id === id))

/** As regras mudaram: quem já aceitou precisa aceitar de novo? */
function AskAgainSheet({ onClose, onSave }: { onClose: () => void; onSave: (askAgain: boolean) => void }) {
  return (
    <ModalSheet title="Pedir novo aceite das regras?" onClose={onClose}>
      <Text style={styles.text}>As regras mudaram. Você pode pedir que quem já passou pelas boas-vindas aceite de novo.</Text>
      <Text style={styles.text}>Até aceitar, a pessoa só lê: não escreve, não reage e, se estiver em call, sai dela. Quem já era membro antes não é afetado.</Text>
      <Button title="Salvar e pedir aceite" variant="contrast" onPress={() => onSave(true)} />
      <Button title="Só salvar" variant="secondary" onPress={() => onSave(false)} />
    </ModalSheet>
  )
}

/** Cargos que pararam de ser dados e que eu posso assumir: salvar de novo resolve. */
function StoppedRoles({ roles, saving, onSave }: { roles: RoleChoices; saving: boolean; onSave: () => void }) {
  const names = roles.offerable.filter((r) => roles.problems[r.id] === 'hierarchy').map((r) => r.name)
  if (names.length === 0) return null
  return (
    <View style={styles.stopped}>
      <Text style={styles.text}>
        As respostas pararam de dar {names.length > 1 ? 'os cargos' : 'o cargo'} {names.join(', ')}, porque quem configurou não pode mais dar. Você pode.
      </Text>
      <Button title="Voltar a dar" variant="secondary" loading={saving} onPress={onSave} />
    </View>
  )
}

function useRoleChoices(serverId: string, access: ServerAccess, problems: Record<string, RoleProblem>): RoleChoices {
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NO_ROLES)
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NO_CHANNELS)
  const context = { channels: channels.map((c) => ({ overwrites: c.overwrites ?? undefined })), canGive: access.canManage }
  const chips = (list: Role[]): ChipItem[] => list.map((r) => ({ id: r.id, name: r.name ?? '' }))
  return { all: chips(roles), offerable: access.can(Perm.MANAGE_ROLES) ? chips(offerableRoles(roles, context)) : [], problems }
}

function Fields({ draft, channels, roles, onChange }: { draft: WelcomeDraft; channels: Channel[]; roles: RoleChoices; onChange: (patch: Partial<WelcomeDraft>) => void }) {
  return (
    <>
      <SwitchRow title="Ligar as boas-vindas" description="Quem entrar daqui para a frente passa por esta apresentação. Quem já está no servidor não vê nada e não perde acesso." value={draft.enabled} onChange={(enabled) => onChange({ enabled })} />
      <SettingsBlock title="Mensagem de boas-vindas" hint="A primeira coisa que a pessoa lê. Pode ficar vazia.">
        <Input label="Mensagem de boas-vindas" value={draft.message} multiline maxLength={LIMITS.message} placeholder="Conte do que é o servidor e o que a pessoa encontra aqui." style={styles.message} onChangeText={(message) => onChange({ message })} />
        <Text style={styles.count}>
          {draft.message.length} de {LIMITS.message}
        </Text>
      </SettingsBlock>
      <SettingsBlock title="Canais sugeridos" hint="Aparecem no fim, como atalho. Cada pessoa vê só os canais a que tem acesso. Até 5.">
        <ChipSelect
          label="Canais sugeridos"
          placeholder="Escolher um canal"
          chosen={pickChannels(channels, draft.channel_ids)}
          options={channels}
          max={LIMITS.channels}
          onAdd={(id) => onChange({ channel_ids: [...draft.channel_ids, id] })}
          onRemove={(id) => onChange({ channel_ids: draft.channel_ids.filter((c) => c !== id) })}
        />
      </SettingsBlock>
      <SettingsBlock title="Regras" hint="Enquanto não aceitar, a pessoa vê o servidor, mas não escreve, não reage e não entra em call.">
        <RulesEditor rules={draft.rules} onChange={(rules) => onChange({ rules })} />
      </SettingsBlock>
      <SettingsBlock title="Perguntas" hint="Cada resposta pode dar cargos. Só entram cargos que você pode dar e que não têm permissão de moderação ou administração.">
        <QuestionsEditor questions={draft.questions} roles={roles} onChange={(questions) => onChange({ questions })} />
      </SettingsBlock>
    </>
  )
}

/** Configurações › Boas-vindas (Gerenciar servidor). */
export function WelcomeSection({ serverId, access }: { serverId: string; access: ServerAccess }) {
  const form = useWelcomeConfig(serverId)
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name ?? '')
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NO_CHANNELS)
  const roles = useRoleChoices(serverId, access, form.saved?.role_problems ?? {})
  const [asking, setAsking] = useState(false)
  const { saved, draft } = form
  if (form.failed) return <LoadFailed text="Não foi possível carregar as boas-vindas." onRetry={form.reload} />
  if (!saved || !draft) return <ActivityIndicator color={colors.textMuted} />
  const save = (): void => {
    if (mustAskAgain(toDraft(saved), draft)) setAsking(true)
    else void form.save(false)
  }
  return (
    <View style={styles.section}>
      {form.dirty ? null : <StoppedRoles roles={roles} saving={form.saving} onSave={() => void form.save(false)} />}
      <Fields draft={draft} channels={channels} roles={roles} onChange={form.change} />
      <SettingsBlock title="O que a pessoa vê">
        <WelcomePreview serverName={serverName} draft={draft} channels={pickChannels(channels, draft.channel_ids)} />
      </SettingsBlock>
      {form.dirty ? <UnsavedBar saving={form.saving} problem={draftProblem(draft)} onReset={form.reset} onSave={save} /> : null}
      {asking ? (
        <AskAgainSheet
          onClose={() => setAsking(false)}
          onSave={(askAgain) => {
            setAsking(false)
            void form.save(askAgain)
          }}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xxl },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  stopped: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderStrong },
  message: { minHeight: 110, textAlignVertical: 'top', paddingVertical: spacing.sm },
  count: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'right' }
})

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { DISAPPEARING_OPTIONS } from '../../../disappearing/lib/disappearing'
import { ChannelWebhooksLink } from '../../../webhooks/components/ChannelWebhooksLink'
import { createChannel, updateChannel, type Channel, type ChannelType } from '../../api/channels'
import { isPrivateCategory } from '../../lib/categoryPrivacy'
import { canSubmitChannel, rulesDefaults, saveChannel, temporaryDefaults, type ChannelFormApi, type TemporarySettings } from '../../lib/channelForm'
import { channelSlug, SLOWMODE_OPTIONS } from '../../lib/channelNames'
import { everyoneRole } from '../../lib/permissions'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ChannelRulesFields } from './ChannelRulesFields'
import { OptionList } from './OptionList'
import { RoleChecklist } from './RoleChecklist'

const NONE: never[] = []
const TYPES = [
  { value: 'text' as const, label: '# Texto' },
  { value: 'voice' as const, label: 'Voz' },
  { value: 'forum' as const, label: 'Fórum' }
]
const DISAPPEARING = DISAPPEARING_OPTIONS.map((o) => ({ value: o.seconds ?? 0, label: o.label }))

const formApi: ChannelFormApi = {
  create: (serverId, name, type, opts) => createChannel(serverId, name, type, opts),
  update: (serverId, channelId, input) => updateChannel(serverId, channelId, input),
  refresh: (serverId) => void useServersStore.getState().loadChannels(serverId)
}

/** Modo lento, prazo das temporárias e visualização única (só no Editar canal). */
function EditFields({ slowmode, onSlowmode, temporary, onTemporary }: { slowmode: number; onSlowmode: (v: number) => void; temporary: TemporarySettings; onTemporary: (v: TemporarySettings) => void }) {
  return (
    <>
      <OptionList chips label="Modo lento" options={SLOWMODE_OPTIONS} value={slowmode} onChange={onSlowmode} hint="Cada membro só pode mandar uma mensagem a cada intervalo. Quem tem Gerenciar mensagens ou Gerenciar canais fica isento." />
      <OptionList chips label="Mensagens temporárias" options={DISAPPEARING} value={temporary.disappearingSeconds} onChange={(disappearingSeconds) => onTemporary({ ...temporary, disappearingSeconds })} hint="As novas mensagens do canal somem depois do prazo. As que já foram enviadas não mudam." />
      <SwitchRow title="Visualização única" description="Membros podem mandar fotos e vídeos que cada pessoa abre uma vez. Nem a moderação consegue abrir." value={temporary.allowViewOnce} onChange={(allowViewOnce) => onTemporary({ ...temporary, allowViewOnce })} />
    </>
  )
}

interface CreateState {
  type: ChannelType
  categoryId: string
  isPrivate: boolean
  roleIds: string[]
}

/** Tipo, categoria e canal privado (só no Criar canal). */
function CreateFields({ serverId, value, onChange }: { serverId: string; value: CreateState; onChange: (v: CreateState) => void }) {
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NONE)
  const categories = useServersStore((s) => s.layoutByServer[serverId]?.categories ?? NONE)
  const selected = categories.find((c) => c.id === value.categoryId)
  const categoryOptions = [{ value: '', label: 'Sem categoria' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]
  return (
    <>
      <OptionList chips label="Tipo do canal" options={TYPES} value={value.type} onChange={(type) => onChange({ ...value, type })} />
      {categories.length > 0 ? (
        <OptionList
          label="Categoria"
          options={categoryOptions}
          value={value.categoryId}
          onChange={(categoryId) => onChange({ ...value, categoryId })}
          hint={isPrivateCategory(selected, everyoneRole(roles)?.id) ? 'Categoria privada: o canal novo só aparece para quem vê a categoria.' : undefined}
        />
      ) : null}
      <SwitchRow
        title="Canal privado"
        description={value.type === 'voice' ? 'Só os cargos escolhidos (e você) veem e entram neste canal.' : 'Só os cargos escolhidos (e você) veem este canal.'}
        value={value.isPrivate}
        onChange={(isPrivate) => onChange({ ...value, isPrivate })}
      />
      {value.isPrivate ? (
        <RoleChecklist label="Quem pode ver" roles={roles} roleIds={value.roleIds} onChange={(roleIds) => onChange({ ...value, roleIds })} empty="Nenhum cargo ainda: só você e o dono vão ver. Crie cargos em Configurações do servidor." />
      ) : null}
    </>
  )
}

interface ChannelFormSheetProps {
  serverId: string
  editing: Channel | null
  categoryId?: string
  type?: ChannelType
  onClose: () => void
}

/** Criar (texto ou voz, numa categoria, público ou privado) ou editar (nome, modo lento, temporárias) um canal. */
export function ChannelFormSheet({ serverId, editing, categoryId, type = 'text', onClose }: ChannelFormSheetProps) {
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  const [create, setCreate] = useState<CreateState>({ type, categoryId: categoryId ?? '', isPrivate: false, roleIds: [] })
  const [slowmode, setSlowmode] = useState(editing?.slowmode_seconds ?? 0)
  const [temporary, setTemporary] = useState(() => temporaryDefaults(editing))
  const [rules, setRules] = useState(() => rulesDefaults(editing))
  const [saving, setSaving] = useState(false)
  const channelType = editing?.type ?? create.type

  const submit = async (): Promise<void> => {
    const slug = channelSlug(name, channelType)
    if (!canSubmitChannel(slug, saving, serverId)) return
    setSaving(true)
    try {
      const input = { serverId, name: slug, editing, type: create.type, private: create.isPrivate, roleIds: create.roleIds, categoryId: create.categoryId, slowmodeSeconds: slowmode, ...temporary, ...rules }
      showToast(await saveChannel(input, formApi))
      onClose()
    } catch (err) {
      showToast(actionErrorMessage(err, 'Falha ao salvar canal.'), 'error')
      setSaving(false)
    }
  }

  return (
    <ModalSheet title={`${editing ? 'Editar' : 'Criar'} canal em ${serverName}`} onClose={saving ? undefined : onClose}>
      <View style={styles.form}>
        <Input label="Nome do canal" placeholder="ex.: off-topic" value={name} onChangeText={setName} maxLength={32} autoCapitalize={channelType === 'voice' ? 'sentences' : 'none'} autoCorrect={false} />
        {editing ? (
          <EditFields slowmode={slowmode} onSlowmode={setSlowmode} temporary={temporary} onTemporary={setTemporary} />
        ) : (
          <CreateFields serverId={serverId} value={create} onChange={setCreate} />
        )}
        <ChannelRulesFields type={channelType} value={rules} onChange={setRules} />
        <ChannelWebhooksLink serverId={serverId} channel={editing} onOpen={onClose} />
        <View style={styles.actions}>
          <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
          <Button title={saving ? 'Salvando…' : editing ? 'Salvar' : 'Criar canal'} onPress={() => void submit()} disabled={saving || !name.trim()} />
        </View>
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})

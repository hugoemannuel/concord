import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { SettingsBlock } from '../../../../shared/ui/SettingsBlock'
import { UnsavedBar } from '../../../../shared/ui/UnsavedBar'
import { ServerCardView } from '../../../serverprofile/components/ServerCardView'
import { ServerProfileFields } from '../../../serverprofile/components/ServerProfileFields'
import { useProfileDraft } from '../../../serverprofile/hooks/useProfileDraft'
import { removeServerIcon, updateServer, uploadServerIcon, type Server } from '../../api/servers'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useServersStore } from '../../store/serversStore'

/** Como no computador (o servidor aceita até 100: nome antigo maior que isto continua inteiro). */
const MAX_SERVER_NAME = 32

/** Roda a ação que devolve o servidor atualizado, troca na lista e avisa o erro. */
async function saveWith(action: () => Promise<Server>, fallback: string, success: string): Promise<boolean> {
  try {
    useServersStore.getState().replaceServer(await action())
    showToast(success)
    return true
  } catch (err) {
    showToast(actionErrorMessage(err, fallback), 'error')
    return false
  }
}

/** Escolhe a imagem do ícone (quadrada, com recorte); null = desistiu. */
async function pickIcon(): Promise<{ uri: string; name: string; mimeType: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  return asset ? { uri: asset.uri, name: asset.fileName ?? 'icon.jpg', mimeType: asset.mimeType ?? 'image/jpeg' } : null
}

function IconField({ server, busy, run }: { server: Server; busy: boolean; run: (fn: () => Promise<unknown>) => void }) {
  const change = (): void =>
    run(async () => {
      const file = await pickIcon()
      if (file) await saveWith(() => uploadServerIcon(server.id, file), 'Não foi possível enviar o ícone.', 'Ícone atualizado.')
    })
  const remove = (): void => run(() => saveWith(() => removeServerIcon(server.id), 'Não foi possível remover o ícone.', 'Ícone removido.'))
  return (
    <View style={styles.icon}>
      <Avatar name={server.name} uri={server.icon_url} size={80} square />
      <View style={styles.iconActions}>
        <Button title="Trocar ícone" variant="secondary" onPress={change} disabled={busy} />
        {server.icon_url ? <Button title="Remover ícone" variant="secondary" onPress={remove} disabled={busy} /> : null}
      </View>
    </View>
  )
}

/** "Perfil do servidor": nome, ícone e o cartão que os outros veem (banner, traços, descrição e jogos). */
export function OverviewSection({ serverId }: { serverId: string }) {
  const server = useServersStore((s) => s.servers.find((sv) => sv.id === serverId))
  const form = useProfileDraft(serverId)
  // Só o que foi digitado: os servidores podem chegar depois de a tela abrir.
  const [typed, setTyped] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!server) return null
  const run = (fn: () => Promise<unknown>): void => {
    setBusy(true)
    void fn().finally(() => setBusy(false))
  }
  const name = typed ?? server.name
  const trimmed = name.trim()
  const renamed = trimmed !== server.name
  const save = async (): Promise<void> => {
    if (renamed && !(await saveWith(() => updateServer(server.id, { name: trimmed }), 'Não foi possível salvar.', 'Servidor atualizado.'))) return
    if (form.dirty && (await form.save())) showToast('Servidor atualizado.')
  }
  const reset = (): void => {
    setTyped(null)
    form.reset()
  }
  return (
    <View style={styles.form}>
      {form.preview ? (
        <SettingsBlock title="Como aparece para os outros">
          <ServerCardView card={{ ...form.preview, name: trimmed || server.name, icon_url: server.icon_url }} />
        </SettingsBlock>
      ) : null}
      <IconField server={server} busy={busy} run={run} />
      <Input label="Nome do servidor" value={name} onChangeText={setTyped} maxLength={Math.max(MAX_SERVER_NAME, server.name.length)} />
      {form.draft ? <ServerProfileFields serverId={serverId} draft={form.draft} onChange={form.change} /> : null}
      {renamed || form.dirty ? <UnsavedBar saving={busy || form.saving} problem={trimmed ? null : 'Escreva um nome para o servidor.'} onReset={reset} onSave={() => run(save)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  icon: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  iconActions: { flex: 1, gap: spacing.sm }
})

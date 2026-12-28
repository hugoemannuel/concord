import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { UploadFile } from '../../../shared/api/upload'
import { joinServerByCode, uploadServerIcon } from '../api/servers'
import { runCreateServer, runJoinServer, type ServerFlowDeps } from '../lib/serverFlows'
import { useServersStore } from '../store/serversStore'
import { ServerIconPicker } from './ServerIconPicker'

const deps: ServerFlowDeps = {
  addServer: (name) => useServersStore.getState().addServer(name),
  setServerIcon: async (serverId, icon) => useServersStore.getState().replaceServer(await uploadServerIcon(serverId, icon)),
  joinServerByCode,
  fetchServers: () => useServersStore.getState().load(),
  success: (text) => showToast(text),
  error: (text) => showToast(text, 'error')
}

/** Um formulário de um campo e um botão (criar ou entrar): o que muda é o texto e a ação. */
function useFlow(run: (value: string) => Promise<string | null>, onDone: (serverId: string) => void) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    if (!value.trim() || busy) return
    setBusy(true)
    const id = await run(value)
    setBusy(false)
    if (id) onDone(id)
  }
  return { value, setValue, busy, submit, ready: value.trim().length > 0 && !busy }
}

/** "Criar ou entrar em um servidor" (o CreateServerModal do desktop). */
export function CreateServerSheet({ onClose, onDone }: { onClose: () => void; onDone: (serverId: string) => void }) {
  const done = (id: string): void => {
    onClose()
    onDone(id)
  }
  const [icon, setIcon] = useState<UploadFile | null>(null)
  const create = useFlow((name) => runCreateServer(deps, name.trim(), icon), done)
  const join = useFlow((code) => runJoinServer(deps, code), done)
  return (
    <ModalSheet title="Criar ou entrar em um servidor" onClose={onClose}>
      <View style={styles.section}>
        <Text style={styles.muted}>Dê um nome e uma personalidade ao seu novo servidor. Você poderá alterar isso a qualquer momento.</Text>
        <Input label="Nome do servidor" placeholder="Ex: Servidor dos Brothers" value={create.value} onChangeText={create.setValue} onSubmitEditing={() => void create.submit()} returnKeyType="done" maxLength={100} />
        <ServerIconPicker name={create.value} uri={icon?.uri} disabled={create.busy} onPick={setIcon} onRemove={() => setIcon(null)} />
        <Button title={create.busy ? 'Criando…' : 'Criar servidor'} onPress={() => void create.submit()} disabled={!create.ready} />
      </View>
      <View style={[styles.section, styles.divided]}>
        <Text style={styles.heading}>Entrar com código</Text>
        <Text style={styles.muted}>Cole o link de convite ou digite o código.</Text>
        <Input label="Código ou link de convite" placeholder="Ex: K7P2QX9M" value={join.value} onChangeText={join.setValue} autoCapitalize="characters" autoCorrect={false} onSubmitEditing={() => void join.submit()} returnKeyType="go" style={styles.mono} />
        <Button title={join.busy ? 'Entrando…' : 'Entrar'} variant="secondary" onPress={() => void join.submit()} disabled={!join.ready} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  divided: { marginTop: spacing.lg, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  heading: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  mono: { fontFamily: 'monospace' }
})

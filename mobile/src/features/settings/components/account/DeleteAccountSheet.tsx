import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { openWeb } from '../../../../shared/lib/openWeb'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { TextLink } from '../../../../shared/ui/TextLink'
import { deleteAccount } from '../../../auth/api/account'
import { submitAccountDeletion, withoutServer, type DeletionFailure, type OwnedServer } from '../../../auth/lib/accountDeletion'
import { useAuthStore } from '../../../auth/store/authStore'
import { ACCOUNT_DELETION_URL } from '../../../legal/lib/legalLinks'
import { leaveDevice } from '../../lib/leaveDevice'
import { NewOwnerSheet } from './NewOwnerSheet'

/** O que deu errado: a mensagem ou os servidores que impedem, cada um com o atalho de passar para outra pessoa. */
function DeletionError({ failure, onTransfer }: { failure: DeletionFailure; onTransfer: (server: OwnedServer) => void }) {
  if (failure.kind === 'message') {
    return (
      <Text accessibilityRole="alert" style={styles.error}>
        {failure.message}
      </Text>
    )
  }
  return (
    <View accessibilityRole="alert" style={styles.servers}>
      <Text style={styles.text}>
        Você é dono de servidores que têm outros membros. Transfira a posse ou apague cada um antes de excluir a conta:
      </Text>
      {failure.servers.map((s) => (
        <View key={s.id} style={styles.server}>
          <Text style={styles.serverName} numberOfLines={2}>
            {s.name}
          </Text>
          <Button title="Transferir posse" label={`Transferir posse de ${s.name}`} variant="secondary" onPress={() => onTransfer(s)} />
        </View>
      ))}
    </View>
  )
}

/** Excluir a conta de vez: o que acontece, a senha atual e a confirmação (textos do desktop). */
export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [failure, setFailure] = useState<DeletionFailure | null>(null)
  const [busy, setBusy] = useState(false)
  const [transferring, setTransferring] = useState<OwnedServer | null>(null)

  async function submit(): Promise<void> {
    setBusy(true)
    const result = await submitAccountDeletion({ password, confirmed, send: deleteAccount })
    setFailure(result)
    if (result) {
      setBusy(false)
      return
    }
    await leaveDevice()
    useAuthStore.setState({ notice: 'Conta excluída.' })
  }

  function transferred(server: OwnedServer): void {
    setTransferring(null)
    setFailure((f) => withoutServer(f, server.id))
  }

  return (
    <ModalSheet title="Excluir conta" onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>
        A conta é excluída na hora e não dá para desfazer. Saem o perfil, os arquivos dele, amizades, conversas a dois e
        os servidores em que você é o único membro.
      </Text>
      <Text style={styles.text}>
        As mensagens que você mandou em servidores e grupos ficam, como de “Usuário removido”. Se quiser que elas sumam,
        apague-as antes.
      </Text>
      <TextLink title="Ver tudo o que acontece" onPress={() => openWeb(ACCOUNT_DELETION_URL)} />
      <Input label="Senha atual" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      <SwitchRow title="Entendo que a exclusão é definitiva." value={confirmed} onChange={setConfirmed} />
      {failure ? <DeletionError failure={failure} onTransfer={setTransferring} /> : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
        <Button title="Excluir conta" variant="danger" onPress={() => void submit()} loading={busy} />
      </View>
      {transferring ? <NewOwnerSheet server={transferring} onClose={() => setTransferring(null)} onDone={() => transferred(transferring)} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  servers: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  server: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  serverName: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})

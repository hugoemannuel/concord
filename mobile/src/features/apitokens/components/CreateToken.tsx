import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { CopyBox } from '../../bots/components/CopyBox'
import type { TokenDraft } from '../lib/tokenDraft'
import { useTokensStore } from '../store/tokensStore'
import { TokenForm } from './TokenForm'

/** O token recém-criado, mostrado uma vez só. */
function NewToken({ token, onDone }: { token: string; onDone: () => void }) {
  return (
    <View style={styles.body}>
      <Text style={styles.text}>Copie agora e guarde num lugar seguro. Ele não aparece de novo.</Text>
      <CopyBox label="Token" value={token} copyLabel="Copiar" />
      <View style={styles.warning}>
        <Ionicons name="alert-circle-outline" size={20} color={colors.textWarning} />
        <Text style={[styles.text, styles.grow]}>Quem tiver este token age pela sua conta, com as permissões que você marcou. Não mande para ninguém nem cole em conversa. Se vazar, apague.</Text>
      </View>
      <Button title="Já guardei" onPress={onDone} />
    </View>
  )
}

/**
 * Criar um token, do botão até "Já guardei". O token fica só no estado deste
 * componente. Enquanto cria e enquanto ele está na tela, a folha não fecha pelo
 * voltar nem por toque fora: ele se perderia.
 */
export function CreateToken() {
  const { permissions, tokens, max } = useTokensStore()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const full = tokens.length >= max
  const close = (): void => {
    setOpen(false)
    setToken(null)
  }
  const create = async (draft: TokenDraft): Promise<string | null> => {
    setBusy(true)
    const result = await useTokensStore.getState().create(draft)
    setBusy(false)
    if (!result.ok) return result.error
    setToken(result.token)
    return null
  }
  const locked = busy || token !== null
  return (
    <>
      <Button title="Criar token" disabled={full} onPress={() => setOpen(true)} />
      {full ? <Text style={styles.muted}>Você já tem {max} tokens, o máximo. Apague um para criar outro.</Text> : null}
      {open ? (
        <ModalSheet title={token ? 'Token criado' : 'Criar token'} onClose={locked ? undefined : close}>
          {token ? <NewToken token={token} onDone={close} /> : <TokenForm permissions={permissions} onCreate={create} onCancel={close} />}
        </ModalSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  grow: { flex: 1 },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  warning: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(240,178,50,0.12)' }
})

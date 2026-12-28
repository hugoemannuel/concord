import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { TokenDraft } from '../lib/tokenDraft'
import { useTokensStore } from '../store/tokensStore'
import { NewToken } from './NewToken'
import { TokenForm } from './TokenForm'

/**
 * Criar um token, do botão até "Já guardei". O token fica só no estado deste componente. Enquanto cria e enquanto
 * ele está na tela, a folha não fecha pelo voltar nem por toque fora: ele se perderia.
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

  return (
    <View style={styles.box}>
      <Button title="Criar token" disabled={full} onPress={() => setOpen(true)} />
      {full ? <Text style={styles.muted}>Você já tem {max} tokens, o máximo. Apague um para criar outro.</Text> : null}
      {open ? (
        <ModalSheet title={token ? 'Token criado' : 'Criar token'} onClose={busy || token ? undefined : close}>
          {token ? <NewToken token={token} onDone={close} /> : <TokenForm permissions={permissions} onCreate={create} onCancel={close} />}
        </ModalSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'flex-start', gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})

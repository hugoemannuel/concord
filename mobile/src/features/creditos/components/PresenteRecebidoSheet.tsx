import { useRouter, type Href } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { CreditsEntry } from '../api/creditos'
import { giftLine, giftSender, giftsTitle } from '../lib/presentesRecebidos'
import { usePresentesStore } from '../store/presentesStore'
import { passo } from './passos'

/** Um presente: quem enviou, quanto e a mensagem. */
function GiftItem({ gift }: { gift: CreditsEntry }) {
  const sender = giftSender(gift)
  return (
    <View style={styles.gift}>
      <Avatar name={sender.name} uri={sender.avatarUrl} size={40} />
      <View style={styles.texts}>
        <Text style={passo.strong}>{giftLine(gift)}</Text>
        {gift.message ? <Text style={passo.text}>{gift.message}</Text> : null}
      </View>
    </View>
  )
}

/** "Você ganhou um presente!": um ou vários numa janela só, em qualquer tela. Fechar marca todos como vistos. */
export function PresenteRecebidoSheet() {
  const router = useRouter()
  const gifts = usePresentesStore((s) => s.gifts)
  const close = (): void => void usePresentesStore.getState().dismiss()
  const seePoints = (): void => {
    close()
    router.push('/configuracoes/creditos' as Href)
  }
  if (gifts.length === 0) return null
  return (
    <ModalSheet title={giftsTitle(gifts.length)} onClose={close}>
      {gifts.map((g) => (
        <GiftItem key={g.id} gift={g} />
      ))}
      <Button title="Ver meus pontos" onPress={seePoints} />
      <Button title="Fechar" label="Fechar o aviso" variant="secondary" onPress={close} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  gift: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0, gap: 2 }
})

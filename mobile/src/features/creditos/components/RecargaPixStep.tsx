import { Image, StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { TopUp } from '../api/creditos'
import { useCopiado } from '../hooks/useCopiado'
import { countdown } from '../lib/metodos'
import { pontosEPreco } from '../lib/pontos'
import { CopyButton } from './CopyButton'
import { passo, Waiting } from './passos'

/**
 * Pix dentro do app: o QR (imagem que veio do nosso servidor, nunca de host de fora), o "copia e cola", os
 * pontos e o preço, a contagem até o prazo e a página do Stripe. Muda sozinho para "recebido".
 */
export function RecargaPixStep({ topUp, onReopen }: { topUp: TopUp; onReopen: () => void }) {
  const now = useNow(1000)
  const { copied, copy } = useCopiado()
  const { code = '', qr = '' } = topUp.pix ?? {}
  return (
    <View style={passo.step}>
      <Text style={passo.text}>Escaneie o QR code no app do seu banco ou copie o código Pix.</Text>
      {qr ? <Image accessibilityLabel="QR code do Pix" accessibilityRole="image" source={{ uri: qr }} resizeMode="contain" style={styles.qr} /> : null}
      <View style={styles.summary}>
        <Text style={passo.strong}>{pontosEPreco(topUp.amount_cents)}</Text>
        <Text style={passo.muted}>Expira em {countdown(Date.parse(topUp.expires_at) - now)}</Text>
      </View>
      <Text selectable numberOfLines={3} style={passo.code}>
        {code}
      </Text>
      <CopyButton id="codigo" label="Copiar código" text={code} copied={copied} onCopy={copy} />
      {topUp.url ? <Button title="Abrir no site do Stripe" variant="secondary" onPress={onReopen} /> : null}
      <Waiting text="Assim que o pagamento cair, seu saldo aparece aqui." />
    </View>
  )
}

const styles = StyleSheet.create({
  qr: { alignSelf: 'center', width: 200, height: 200, borderRadius: radius.md, borderWidth: spacing.sm, borderColor: colors.white, backgroundColor: colors.white },
  summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs }
})

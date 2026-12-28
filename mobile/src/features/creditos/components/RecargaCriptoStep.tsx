import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import type { Coin, PayInfo, TopUp } from '../api/creditos'
import { useCopiado } from '../hooks/useCopiado'
import { payLabels } from '../lib/creditos'
import { pontosEPreco } from '../lib/pontos'
import { CopyButton } from './CopyButton'
import { passo, Waiting } from './passos'

interface Props {
  topUp: TopUp
  pay: PayInfo
  coins: Coin[] | null
  onReopen: () => void
}

/**
 * Cripto: o que precisa chegar (a carteira pode descontar a taxa de rede do que envia, e o que chega a menos
 * não credita sozinho), o endereço e a rede para copiar; a página da NOWPayments tem o QR.
 */
export function RecargaCriptoStep({ topUp, pay, coins, onReopen }: Props) {
  const { coin, network } = payLabels(pay, coins)
  const { copied, copy } = useCopiado()
  return (
    <View style={passo.step}>
      <Text style={passo.strong}>{pontosEPreco(topUp.amount_cents)}</Text>
      <Text style={passo.text}>
        O valor que precisa <Text style={passo.bold}>chegar</Text> é exatamente{' '}
        <Text style={passo.bold}>
          {pay.amount} {coin}
        </Text>
        , pela rede <Text style={passo.bold}>{network}</Text>.
      </Text>
      <Text style={passo.text}>
        Carteiras e corretoras costumam descontar a taxa de rede do valor enviado. Se a sua faz isso, envie o valor mais a taxa: o que conta é o que chega no endereço.
      </Text>
      <Text style={passo.muted}>Se chegar menos, entram só os pontos proporcionais ao que chegou.</Text>
      <Text selectable style={passo.code}>
        {pay.address}
      </Text>
      <View style={passo.row}>
        <CopyButton id="valor" label="Copiar valor" text={pay.amount} copied={copied} onCopy={copy} />
        <CopyButton id="endereco" label="Copiar endereço" text={pay.address} copied={copied} onCopy={copy} />
      </View>
      {topUp.url ? <Button title="Abrir página com QR" variant="secondary" onPress={onReopen} /> : null}
      <Waiting text="O saldo entra quando a rede confirmar. Pode levar alguns minutos." />
    </View>
  )
}

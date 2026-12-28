import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import type { CreditsView, TopUp } from '../api/creditos'
import { useRecargaPolling } from '../hooks/useRecargaPolling'
import { creditedPartially, partialNotice } from '../lib/creditos'
import { METHOD_LABEL, methodOptions } from '../lib/metodos'
import { formatPontos } from '../lib/pontos'
import { giftSentText } from '../lib/presente'
import { useRecargaStore, type RecargaState } from '../store/recargaStore'
import { OptionCard } from './OptionCard'
import { passo, StepDone, StepError, Waiting } from './passos'
import { RecargaCriptoStep } from './RecargaCriptoStep'
import { RecargaMoedaStep } from './RecargaMoedaStep'
import { RecargaPixStep } from './RecargaPixStep'
import { RecargaValorStep } from './RecargaValorStep'

/** O texto do recebido: a cripto que chegou a menos diz quanto entrou. */
function paidText(topUp: TopUp, giftName?: string): string {
  if (creditedPartially(topUp)) return partialNotice(topUp)
  if (giftName) return giftSentText(giftName)
  return `Pagamento recebido. ${formatPontos(topUp.amount_cents)} entraram no seu saldo.`
}

/** A escolha do pagamento: Pix, Cartão e Cripto, só os ligados. A recarga que expira volta para cá, com o aviso. */
function MetodoStep({ view, s }: { view: CreditsView; s: RecargaState }) {
  return (
    <View style={passo.step}>
      {methodOptions(view.providers).map((m) => (
        <OptionCard key={m} label={METHOD_LABEL[m]} onPress={() => s.chooseMethod(m)} />
      ))}
      <StepError text={s.error} />
    </View>
  )
}

/** Esperando o pagamento: Pix dentro do app, cripto ou a página do Stripe (cartão). */
function AguardandoStep({ topUp, s }: { topUp: TopUp; s: RecargaState }) {
  if (topUp.pix) return <RecargaPixStep topUp={topUp} onReopen={s.reopen} />
  if (topUp.pay) return <RecargaCriptoStep topUp={topUp} pay={topUp.pay} coins={s.coins} onReopen={s.reopen} />
  return (
    <View style={passo.step}>
      <Waiting text="Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo aparece aqui." />
      <Button title="Abrir de novo" onPress={s.reopen} />
    </View>
  )
}

/** O passo atual da compra: meio → valor → moeda (cripto) → aguardando → recebido. */
export function RecargaPassos({ view, onClose }: { view: CreditsView; onClose: () => void }) {
  const s = useRecargaStore()
  useRecargaPolling(s.step)
  if (s.step === 'paid' && s.topUp) return <StepDone text={paidText(s.topUp, s.giftTo?.name)} onClose={onClose} />
  if (s.step === 'waiting' && s.topUp) return <AguardandoStep topUp={s.topUp} s={s} />
  if (s.step === 'method') return <MetodoStep view={view} s={s} />
  if (s.step === 'coin') return <RecargaMoedaStep coins={s.coins} amountCents={s.amountCents} busy={s.busy} error={s.error} onChoose={(code) => void s.start(code)} />
  return <RecargaValorStep view={view} method={s.method} busy={s.busy} error={s.error} onSubmit={s.chooseAmount} />
}

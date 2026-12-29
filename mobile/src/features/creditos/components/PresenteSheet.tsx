import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { CreditsView } from '../api/creditos'
import { buyBackTo, giftSentText, giftSummary, type PickedFriend } from '../lib/presente'
import { buyLabel, confirmText, OWN_LABEL, PAY_TITLE, payOptions, sendableText } from '../lib/transferir'
import { usePresenteStore } from '../store/presenteStore'
import { useRecargaStore, type RecargaStep } from '../store/recargaStore'
import { OptionCard } from './OptionCard'
import { passo, StepDone, StepError } from './passos'
import { PresenteForm } from './PresenteForm'
import { RecargaPassos } from './RecargaPassos'

interface StepProps {
  view: CreditsView
  friend: PickedFriend
}

/** O porquê de não valer, se já não está escrito nas dicas do cartão. */
const withReason = (hints: string[], reason: string | null): string[] => (reason && !hints.includes(reason) ? [...hints, reason] : hints)

/** "Como você quer enviar?": do meu saldo ou comprando para o amigo. */
function PagamentoStep({ view, friend }: StepProps) {
  const { amountCents, message, review, buy, back } = usePresenteStore()
  const options = payOptions(view, amountCents)
  return (
    <View style={passo.step}>
      <Text style={passo.strong}>{PAY_TITLE}</Text>
      <OptionCard label={OWN_LABEL} hints={withReason([sendableText(view)], options.own.reason)} disabled={!options.own.enabled} onPress={() => review(amountCents, message)} />
      <OptionCard label={buyLabel(friend.name)} hints={withReason([], options.buy.reason)} disabled={!options.buy.enabled} onPress={buy} />
      <Button title="Voltar" variant="secondary" onPress={back} />
    </View>
  )
}

/** "Enviar 10 pontos para Bia? Não dá para desfazer.", com a mensagem e o erro. */
function ConfirmStep({ friend }: StepProps) {
  const { amountCents, message, busy, error, back, send } = usePresenteStore()
  return (
    <View style={passo.step}>
      <Text style={passo.strong}>{confirmText(amountCents, friend.name)}</Text>
      {message ? <Text style={passo.text}>{message}</Text> : null}
      <View style={passo.row}>
        <View style={passo.grow}>
          <Button title="Voltar" variant="secondary" disabled={busy} onPress={back} />
        </View>
        <View style={passo.grow}>
          <Button title="Enviar" loading={busy} onPress={() => void send()} />
        </View>
      </View>
      <StepError text={error} />
    </View>
  )
}

/** Antes de criar a cobrança dá para trocar a forma de pagar; da espera também (a recarga segue pendente). */
const canGoBack = (step: RecargaStep): boolean => step === 'method' || step === 'coin' || step === 'waiting'

/** A compra para o amigo: o resumo e os passos da recarga de presente, com os pontos e o amigo já escolhidos. */
function CompraStep({ view, friend }: StepProps) {
  const { amountCents, back, hide } = usePresenteStore()
  const step = useRecargaStore((s) => s.step)
  const rewind = (): void => (buyBackTo(view, step) === 'method' ? useRecargaStore.getState().back() : back())
  return (
    <View style={passo.step}>
      {step === 'paid' ? null : <Text style={passo.muted}>{giftSummary(amountCents, friend.name)}</Text>}
      <RecargaPassos view={view} onClose={hide} />
      {canGoBack(step) ? <Button title="Voltar" variant="secondary" onPress={rewind} /> : null}
    </View>
  )
}

/** O passo atual: formulário → como enviar → confirmação → enviado, ou a compra. */
function Passo({ view }: { view: CreditsView }) {
  const { step, friend, hide } = usePresenteStore()
  if (!friend || step === 'form') return <PresenteForm view={view} />
  if (step === 'done') return <StepDone text={giftSentText(friend.name)} onClose={hide} />
  if (step === 'confirm') return <ConfirmStep view={view} friend={friend} />
  return step === 'buy' ? <CompraStep view={view} friend={friend} /> : <PagamentoStep view={view} friend={friend} />
}

/** A janela "Enviar presente". Não fecha enquanto envia do saldo (a resposta ficaria sem dono). */
export function PresenteSheet({ view }: { view: CreditsView }) {
  const busy = usePresenteStore((s) => s.busy)
  return (
    <ModalSheet title="Enviar presente" onClose={busy ? undefined : usePresenteStore.getState().hide}>
      <Passo view={view} />
    </ModalSheet>
  )
}

import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { Button } from '../../../shared/ui/Button'
import type { CreditsView } from '../api/creditos'
import { methodOptions } from '../lib/metodos'
import { useRecargaStore, type RecargaStep } from '../store/recargaStore'
import { RecargaPassos } from './RecargaPassos'

/** "Voltar": da espera, sempre (a recarga segue pendente na lista); com mais de um meio, também do valor e da moeda. */
const canGoBack = (view: CreditsView, step: RecargaStep): boolean => step === 'waiting' || (methodOptions(view.providers).length > 1 && (step === 'amount' || step === 'coin'))

/** A janela "Comprar pontos" (só para mim). */
export function RecargaSheet({ view }: { view: CreditsView }) {
  const step = useRecargaStore((s) => s.step)
  const { hide, back } = useRecargaStore.getState()
  return (
    <ModalSheet title="Comprar pontos" onClose={hide}>
      <RecargaPassos view={view} onClose={hide} />
      {canGoBack(view, step) ? <Button title="Voltar" variant="secondary" onPress={back} /> : null}
    </ModalSheet>
  )
}

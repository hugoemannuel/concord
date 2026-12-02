import type { ApoioCharge, ApoioView } from '../api/apoio'
import type { ApoioStep as Step } from '../store/apoioStore'
import ApoioAmountStep from './ApoioAmountStep'
import ApoioPaidStep from './ApoioPaidStep'
import ApoioPixStep from './ApoioPixStep'

export interface ApoioStepProps {
  view: ApoioView
  step: Step
  charge: ApoioCharge | null
  busy: boolean
  error: string | null
  paidPosition: number
  copied: boolean
  onDonate(amountCents: number): void
  onCopy(): void
  onClose(): void
}

/** O passo atual da janela: valor → Pix → recebido. */
function ApoioStep(p: ApoioStepProps): React.JSX.Element | null {
  if (p.step === 'paid') return <ApoioPaidStep position={p.paidPosition} onClose={p.onClose} />
  if (p.step === 'pix' && p.charge) return <ApoioPixStep charge={p.charge} copied={p.copied} onCopy={p.onCopy} />
  return <ApoioAmountStep view={p.view} busy={p.busy} error={p.error} onDonate={p.onDonate} />
}

export default ApoioStep

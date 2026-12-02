import { useEffect, useState } from 'react'
import { copyText } from '../../../shared/lib/clipboard'
import Modal from '../../../shared/ui/Modal'
import type { ApoioView } from '../api/apoio'
import { useApoioStore } from '../store/apoioStore'
import ApoioAmountStep, { APOIO_TITLE_ID } from './ApoioAmountStep'
import ApoioPaidStep from './ApoioPaidStep'
import ApoioPixStep from './ApoioPixStep'

const POLL_MS = 5000

/** A janela da campanha, em passos: valor → Pix → recebido. */
function ApoioModal({ view }: { view: ApoioView }): React.JSX.Element {
  const { step, charge, busy, error, paidPosition, donate, hide, poll } = useApoioStore()
  const [copied, setCopied] = useState(false)

  // Confere a cobrança enquanto espera (se o aviso do WS se perder).
  useEffect(() => {
    if (step !== 'pix') return
    const id = window.setInterval(() => void poll(), POLL_MS)
    return () => window.clearInterval(id)
  }, [step, poll])

  useEffect(() => setCopied(false), [charge?.id])

  const copy = (): void => {
    if (!charge) return
    copyText(charge.qr_code)
    setCopied(true)
  }

  return (
    <Modal open labelledBy={APOIO_TITLE_ID} onClose={hide}>
      <div className="min-h-0 overflow-y-auto">
        {step === 'amount' && <ApoioAmountStep view={view} busy={busy} error={error} onDonate={(c) => void donate(c)} />}
        {step === 'pix' && charge && <ApoioPixStep charge={charge} copied={copied} onCopy={copy} />}
        {step === 'paid' && <ApoioPaidStep position={paidPosition} onClose={hide} />}
      </div>
    </Modal>
  )
}

export default ApoioModal

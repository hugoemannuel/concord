import { useEffect, useState } from 'react'
import { copyText } from '../../../shared/lib/clipboard'
import Modal from '../../../shared/ui/Modal'
import type { ApoioView } from '../api/apoio'
import { useApoioPolling } from '../hooks/useApoioPolling'
import { useApoioStore } from '../store/apoioStore'
import { APOIO_TITLE_ID } from './ApoioAmountStep'
import ApoioStep from './ApoioStep'

/** A janela da campanha, ligada ao store. */
function ApoioModal({ view }: { view: ApoioView }): React.JSX.Element {
  const { step, charge, busy, error, paidPosition, donate, hide } = useApoioStore()
  const [copied, setCopied] = useState(false)
  useApoioPolling(step)
  useEffect(() => setCopied(false), [charge?.id])

  const copy = (): void => {
    copyText(charge?.qr_code ?? '')
    setCopied(true)
  }

  return (
    <Modal open bare={step === 'amount'} labelledBy={APOIO_TITLE_ID} onClose={hide}>
      <div className="min-h-0 overflow-y-auto">
        <ApoioStep
          view={view}
          step={step}
          charge={charge}
          busy={busy}
          error={error}
          paidPosition={paidPosition}
          copied={copied}
          onDonate={(c) => void donate(c)}
          onCopy={copy}
          onClose={hide}
        />
      </div>
    </Modal>
  )
}

export default ApoioModal

import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ApoioView } from '../api/apoio'
import { useApoioPolling } from '../hooks/useApoioPolling'
import { useApoioStore } from '../store/apoioStore'
import { ApoioStep } from './ApoioStep'

/** A janela da campanha (folha de baixo), ligada ao store. */
export function ApoioSheet({ view }: { view: ApoioView }) {
  const step = useApoioStore((s) => s.step)
  const charge = useApoioStore((s) => s.charge)
  const busy = useApoioStore((s) => s.busy)
  const error = useApoioStore((s) => s.error)
  const paidPosition = useApoioStore((s) => s.paidPosition)
  const [copied, setCopied] = useState(false)
  useApoioPolling(step)
  useEffect(() => setCopied(false), [charge?.id])
  const { donate, hide } = useApoioStore.getState()

  const copy = (): void => {
    Clipboard.setStringAsync(charge?.qr_code ?? '')
      .then(() => setCopied(true))
      .catch(() => showToast('Não foi possível copiar.', 'error'))
  }

  return (
    <ModalSheet title="Apoie a Salinha" onClose={hide}>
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
    </ModalSheet>
  )
}

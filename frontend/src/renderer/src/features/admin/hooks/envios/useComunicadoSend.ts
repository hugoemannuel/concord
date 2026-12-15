import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import {
  sendComunicado,
  sendComunicadoTest,
  type ComunicadoInput,
  type ComunicadoResult
} from '../../api/envios/comunicados'
import { isRepeated, sendErrorMessage } from '../../lib/envios/comunicado'
import type { ComunicadoOverviewState } from './useComunicadoOverview'

export interface LastSend {
  input: ComunicadoInput
  result: ComunicadoResult
}

export interface ComunicadoSendState {
  busy: 'test' | 'send' | null
  last: LastSend | null
  /** O servidor pediu a confirmação do repetido: o pedido espera aqui. */
  repeat: ComunicadoInput | null
  dismissRepeat(): void
  test(text: string): Promise<void>
  send(input: ComunicadoInput): Promise<void>
}

/** "Mandar só para mim", o envio de verdade e o resultado do último. */
export function useComunicadoSend(
  onTested: (text: string) => void,
  overview: Pick<ComunicadoOverviewState, 'reload' | 'watch'>
): ComunicadoSendState {
  const [busy, setBusy] = useState<'test' | 'send' | null>(null)
  const [last, setLast] = useState<LastSend | null>(null)
  const [repeat, setRepeat] = useState<ComunicadoInput | null>(null)

  const test = async (text: string): Promise<void> => {
    setBusy('test')
    try {
      const res = await sendComunicadoTest(text)
      if (res.sent === 1) {
        onTested(text.trim())
        showToast.success('Foi para a sua DM com o Salinha Bot. Confira como ficou.')
      } else {
        showToast.error('Não chegou na sua DM. Tente de novo.')
      }
    } catch (err) {
      showToast.error(sendErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const send = async (input: ComunicadoInput): Promise<void> => {
    setBusy('send')
    setRepeat(null)
    overview.watch(true)
    try {
      setLast({ input, result: await sendComunicado(input) })
    } catch (err) {
      if (isRepeated(err)) setRepeat({ ...input, confirm_repeat: true })
      else showToast.error(sendErrorMessage(err))
    } finally {
      setBusy(null)
      overview.watch(false)
      void overview.reload()
    }
  }

  return { busy, last, repeat, dismissRepeat: () => setRepeat(null), test, send }
}

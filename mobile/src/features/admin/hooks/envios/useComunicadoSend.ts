// Porte do desktop (frontend/src/renderer/src/features/admin/hooks/envios/useComunicadoSend.ts).
import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { fetchComunicados, sendComunicado, sendComunicadoTest, type ComunicadoInput, type ComunicadoResult } from '../../api/envios/comunicados'
import { isRepeated, sendErrorMessage } from '../../lib/envios/comunicado'
import { followSend, lostAnswer } from '../../lib/envios/followSend'
import { useComunicadoDraftStore } from '../../store/comunicadoDraftStore'

export interface LastSend {
  input: ComunicadoInput
  result: ComunicadoResult
}

export interface ComunicadoSendState {
  busy: 'test' | 'send' | null
  last: LastSend | null
  /** O servidor pediu a confirmação do repetido: o pedido espera aqui. */
  repeat: ComunicadoInput | null
  dismissRepeat: () => void
  test: (text: string) => Promise<void>
  /** `known`: os envios que já existiam (para achar este, se a resposta se perder). */
  send: (input: ComunicadoInput, known: ReadonlySet<string>) => Promise<void>
}

export const UNKNOWN_RESULT = 'A conexão caiu, mas o envio pode ter saído. Confira em Enviados antes de mandar de novo.'

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Manda; se a resposta se perder no caminho, acompanha o envio no servidor até o resultado. */
async function deliver(input: ComunicadoInput, known: ReadonlySet<string>): Promise<ComunicadoResult | null> {
  try {
    return await sendComunicado(input)
  } catch (err) {
    if (!lostAnswer(err)) throw err
    const followed = await followSend(input.text, known, { load: fetchComunicados, wait })
    if (followed.kind === 'result') return followed.result
    if (followed.kind === 'none') throw err
    return null
  }
}

/** "Mandar só para mim", o envio de verdade e o resultado do último. */
export function useComunicadoSend(): ComunicadoSendState {
  const [busy, setBusy] = useState<'test' | 'send' | null>(null)
  const [last, setLast] = useState<LastSend | null>(null)
  const [repeat, setRepeat] = useState<ComunicadoInput | null>(null)

  const test = async (text: string): Promise<void> => {
    setBusy('test')
    try {
      const { sent } = await sendComunicadoTest(text)
      if (sent === 1) useComunicadoDraftStore.getState().markTested(text.trim())
      showToast(sent === 1 ? 'Foi para a sua DM com o Salinha Bot. Confira como ficou.' : 'Não chegou na sua DM. Tente de novo.', sent === 1 ? 'info' : 'error')
    } catch (err) {
      showToast(sendErrorMessage(err), 'error')
    }
    setBusy(null)
  }

  const send = async (input: ComunicadoInput, known: ReadonlySet<string>): Promise<void> => {
    setBusy('send')
    setRepeat(null)
    try {
      const result = await deliver(input, known)
      if (result) setLast({ input, result })
      else showToast(UNKNOWN_RESULT, 'error')
    } catch (err) {
      if (isRepeated(err)) setRepeat({ ...input, confirm_repeat: true })
      else showToast(sendErrorMessage(err), 'error')
    }
    setBusy(null)
  }

  return { busy, last, repeat, dismissRepeat: () => setRepeat(null), test, send }
}

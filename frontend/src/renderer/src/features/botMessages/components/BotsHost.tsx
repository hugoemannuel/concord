import { useEffect } from 'react'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'
import { useInteractionStore } from '../store/interactionStore'
import BotModal from './BotModal'

/** O que os bots abrem por cima do app. Sai junto com a conta: nada passa para a próxima. */
export default function BotsHost(): React.JSX.Element {
  useEffect(
    () => () => {
      useInteractionStore.getState().reset()
      useCommandStore.getState().reset()
      useCommandFormStore.getState().reset()
    },
    []
  )
  return <BotModal />
}

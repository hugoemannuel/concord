import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'
import { useInteractionStore } from '../store/interactionStore'
import { BotModal } from './BotModal'

/** Respostas dos bots e o que eles abrem por cima do app. Sai junto com a conta: nada passa para a próxima. */
export function BotsHost() {
  useEffect(() => {
    const off = onWsEvent((event) => {
      if (event.type.startsWith('interaction:')) useInteractionStore.getState().handleWsEvent(event)
    })
    return () => {
      off()
      useInteractionStore.getState().reset()
      useCommandStore.getState().reset()
      useCommandFormStore.getState().reset()
    }
  }, [])
  return <BotModal />
}

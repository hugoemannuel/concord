import { reportAppError } from './errorSink'

export interface Listeners<A extends unknown[]> {
  /** Inscreve e devolve o "desligar". */
  add: (listener: (...args: A) => void) => () => void
  emit: (...args: A) => void
}

/**
 * Lista de ouvintes em que um não cala o outro: o que lança vai para o relatório de erros e os seguintes
 * recebem o aviso do mesmo jeito.
 */
export function createListeners<A extends unknown[] = []>(): Listeners<A> {
  const listeners = new Set<(...args: A) => void>()
  return {
    add: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emit: (...args) => {
      listeners.forEach((listener) => {
        try {
          listener(...args)
        } catch (error) {
          reportAppError(error, 'evento')
        }
      })
    }
  }
}

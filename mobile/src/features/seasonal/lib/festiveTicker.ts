// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/festiveTicker.ts): mantenha os dois iguais.
// Relógio dos enfeites que aparecem "de vez em quando" (o trenó, os presentes):
// espera, dispara, sorteia a espera seguinte. Sem React, para testar com o
// relógio falso.

export interface TickerDeps {
  /** Milissegundos até o próximo disparo; `first` é a espera logo depois de começar. */
  nextDelay: (first: boolean) => number
  onTick: () => void
}

export interface Ticker {
  start: () => void
  stop: () => void
}

export function createTicker({ nextDelay, onTick }: TickerDeps): Ticker {
  let timer: ReturnType<typeof setTimeout> | null = null

  const schedule = (first: boolean): void => {
    timer = setTimeout(() => {
      try {
        onTick()
      } catch (err) {
        // Enfeite é enfeite: um erro aqui não pode parar os próximos nem subir para o app.
        console.error('[natal] enfeite falhou:', err)
      }
      schedule(false)
    }, nextDelay(first))
  }

  const stop = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  return {
    start: () => {
      stop()
      schedule(true)
    },
    stop
  }
}

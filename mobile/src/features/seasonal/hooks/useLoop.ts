import { useEffect, useState } from 'react'
import { Animated, Easing } from 'react-native'

/**
 * Um relógio de 0 a 1 que recomeça a cada `ms`. É o Animated do próprio React Native, que roda inteiro na thread da
 * interface sem passar pela árvore do React a cada quadro: os enfeites ficam ligados o tempo todo por cima do app.
 */
export function useLoop(ms: number, running: boolean): Animated.Value {
  const [clock] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!running) return
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [clock, ms, running])
  return clock
}

/** Uma passagem só, de 0 a 1; `onEnd` quando chega ao fim. */
export function usePass(ms: number, onEnd: () => void): Animated.Value {
  const [clock] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const run = Animated.timing(clock, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true })
    run.start(({ finished }) => {
      if (finished) onEnd()
    })
    return () => run.stop()
    // Só ao entrar em cena: o que já está passando termina sozinho.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return clock
}

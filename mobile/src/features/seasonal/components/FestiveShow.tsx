import { useEffect, useReducer, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { catchServerGift, requestWavePlan } from '../api/natalGifts'
import { EMPTY_SHOW, showReducer } from '../lib/festiveShow'
import { popGift } from '../lib/popGift'
import { startShow } from '../lib/showDriver'
import type { Stage } from '../lib/stage'
import { FireworkBurst } from './FireworkBurst'
import { GiftBox } from './GiftBox'
import { Sleigh } from './Sleigh'

/** Os sons de Natal ficam no computador. */
const silent = (): void => {}

/**
 * De vez em quando o trenó cruza a tela e caem presentes; tocar num presente estoura fogos. Quem sorteia a leva e conta
 * os presentes é o servidor; sem ele caem só os de enfeite. Com `paused` nada novo entra em cena, e o relógio segue.
 */
export function FestiveShow({ stage, paused }: { stage: Stage; paused: boolean }) {
  const [show, dispatch] = useReducer(showReducer, EMPTY_SHOW)
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])
  useEffect(() => startShow({ dispatch, canPlay: () => !pausedRef.current, requestWave: requestWavePlan }), [])

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {show.pass ? <Sleigh key={show.passKey} pass={show.pass} stage={stage} onEnd={() => dispatch({ type: 'flyEnd' })} /> : null}
      {show.gifts.map((gift) => (
        <GiftBox key={gift.id} gift={gift} stage={stage} onLand={() => dispatch({ type: 'land', id: gift.id })} onPop={(x, y) => popGift(show, gift.id, x, y, { dispatch, playSound: silent, catchGift: catchServerGift })} />
      ))}
      {show.bursts.map((burst) => (
        <FireworkBurst key={burst.id} burst={burst} onEnd={() => dispatch({ type: 'burstEnd', id: burst.id })} />
      ))}
    </View>
  )
}

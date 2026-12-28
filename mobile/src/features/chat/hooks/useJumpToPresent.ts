import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import type { Message } from '../api/messages'
import { advanceJump, animatesToEnd, countNewSince, followsEnd, JUMP_INITIAL } from '../lib/jumpToPresent'

interface JumpInput<T> {
  messages: Message[]
  meId: string | undefined
  listRef: RefObject<FlatList<T> | null>
  /** Guarda se a pessoa está no fim: a reconexão decide por ele se troca a lista (useRoomMessages). */
  atEnd: RefObject<boolean>
  /** Vendo um trecho antigo: voltar ao fim é buscar as mais novas. */
  detached: boolean
  missed: number
  onReturn: () => void
}

/** O botão "voltar às mensagens recentes" e a lista que acompanha o que eu envio. */
export function useJumpToPresent<T>({ messages, meId, listRef, atEnd, detached, missed, onReturn }: JumpInput<T>) {
  const [jump, setJump] = useState(JUMP_INITIAL)
  const scroll = useRef({ offset: 0, height: 0, content: 0 })
  const latest = messages[0]

  const onScroll = useStableCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = nativeEvent.contentOffset.y
    const height = nativeEvent.layoutMeasurement.height
    const content = nativeEvent.contentSize.height
    const following = followsEnd(atEnd.current, scroll.current, { offset, content })
    scroll.current = { offset, height, content }
    atEnd.current = following && !detached
    setJump((prev) => advanceJump(prev, following ? 0 : offset, height, latest?.created_at ?? null))
  })

  const scrollToEnd = useCallback(() => {
    const { offset, height } = scroll.current
    listRef.current?.scrollToOffset({ offset: 0, animated: animatesToEnd(offset, height) })
  }, [listRef])

  // O Android só acompanha a próxima se a lista já parou no fim: numa rajada, ficava para trás.
  const sizedWith = useRef(latest?.id)
  const onContentSizeChange = useStableCallback((_width: number, content: number) => {
    // Cresceu sem chegar mensagem (as antigas sendo desenhadas): não é motivo para a lista ter saído do fim.
    if (sizedWith.current === latest?.id) scroll.current.content = content
    sizedWith.current = latest?.id
    if (atEnd.current && !detached) scrollToEnd()
  })

  // Do trecho antigo, vai ao fim só quando as novas chegam: descer antes mostraria o fim do trecho no caminho.
  const returning = useRef(false)
  const returnToPresent = useStableCallback(() => {
    setJump(JUMP_INITIAL)
    returning.current = detached
    if (detached) onReturn()
    else scrollToEnd()
  })
  useEffect(() => {
    if (detached || !returning.current) return
    returning.current = false
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [detached, listRef])

  // Enviei (daqui ou de outro aparelho): a conversa desce até a minha mensagem, como no desktop.
  const mine = latest && latest.author_id === meId ? latest.id : null
  const lastMine = useRef(mine)
  useEffect(() => {
    if (mine && mine !== lastMine.current && !detached) scrollToEnd()
    lastMine.current = mine
  }, [mine, detached, scrollToEnd])

  const newCount = detached ? missed : countNewSince(messages, jump.leftAt, meId)
  return { visible: detached || jump.far || newCount > 0, newCount, onScroll, onContentSizeChange, returnToPresent }
}

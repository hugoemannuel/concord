import { useEffect, useRef, type RefObject } from 'react'
import type { FlatList } from 'react-native'
import { tailKey } from '../lib/tailKey'
import { useInteractionStore } from '../store/interactionStore'

/** Usou um comando ou o bot respondeu só para mim: a conversa (lista invertida) desce até lá. Dispensar não mexe nela. */
export function useTailScroll<T>(room: string | undefined, listRef: RefObject<FlatList<T> | null> | undefined): void {
  const key = useInteractionStore((s) => (room ? tailKey(s, room) : 0))
  const seen = useRef(key)
  useEffect(() => {
    if (key > seen.current) listRef?.current?.scrollToOffset({ offset: 0, animated: true })
    seen.current = key
  }, [key, listRef])
}

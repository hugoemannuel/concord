import { useMemo, useRef, type ComponentRef, type RefObject } from 'react'
import { ScrollView, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import type { RailViewport } from '../lib/railAutoScroll'

export interface RailScroller {
  viewport: RefObject<RailViewport>
  scrollTo: (offset: number) => void
}

/** A rolagem do trilho, para o arrasto poder rolar a lista: o que ligar no ScrollView e o que passar para os servidores. */
export function useRailScroller() {
  const list = useRef<ComponentRef<typeof ScrollView>>(null)
  const viewport = useRef<RailViewport>({ offset: 0, max: 0, height: 0 })
  return useMemo(() => {
    let content = 0
    const measure = (): void => void (viewport.current.max = Math.max(content - viewport.current.height, 0))
    const scroller: RailScroller = {
      viewport,
      scrollTo: (y) => {
        viewport.current.offset = y
        list.current?.scrollTo({ y, animated: false })
      }
    }
    return {
      scroller,
      props: {
        ref: list,
        scrollEventThrottle: 16,
        onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void (viewport.current.offset = e.nativeEvent.contentOffset.y),
        onLayout: (e: LayoutChangeEvent) => {
          viewport.current.height = e.nativeEvent.layout.height
          measure()
        },
        onContentSizeChange: (_width: number, height: number) => {
          content = height
          measure()
        }
      }
    }
  }, [])
}

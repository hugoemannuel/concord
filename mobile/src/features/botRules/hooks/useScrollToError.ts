import { useEffect, useRef, type RefObject } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native'
import { errorPart, type FieldErrors } from '../lib/problems'

const MARGIN = 16

export interface ErrorScroll {
  ref: RefObject<ScrollViewInstance | null>
  /** Diz onde a parte ficou na tela ("trigger", "actions", "actions[1]"…). */
  place: (part: string) => (e: LayoutChangeEvent) => void
}

/** Depois de cada recusa (não a cada correção), rola até a primeira parte com erro. */
export function useScrollToError(errors: FieldErrors, refusals: number): ErrorScroll {
  const ref = useRef<ScrollViewInstance>(null)
  const tops = useRef<Record<string, number>>({})
  const latest = useRef(errors)
  useEffect(() => {
    latest.current = errors
  }, [errors])
  useEffect(() => {
    const part = errorPart(latest.current)
    if (refusals === 0 || !part) return
    const inside = part.startsWith('actions') ? (tops.current.actions ?? 0) : 0
    ref.current?.scrollTo({ y: Math.max(0, inside + (tops.current[part] ?? 0) - MARGIN), animated: true })
  }, [refusals])
  return {
    ref,
    place: (part) => (e) => {
      tops.current[part] = e.nativeEvent.layout.y
    }
  }
}

import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'

/** O banner pode se mexer? Não para quem pediu menos movimento no sistema. */
export function useBannerMotion(): boolean {
  return !useMediaQuery('(prefers-reduced-motion: reduce)')
}

import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'

export const useReducedMotion = (): boolean => useMediaQuery('(prefers-reduced-motion: reduce)')

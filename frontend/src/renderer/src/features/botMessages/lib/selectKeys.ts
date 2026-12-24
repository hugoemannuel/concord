import { nextMenuIndex } from '../../../shared/lib/menuNav'

/** Tecla com a lista de um bot aberta: item a destacar, escolher, fechar, ou nada com ela. */
export function selectKeyAction(key: string, current: number, count: number): number | 'pick' | 'close' | null {
  if (key === 'Enter' || key === ' ') return 'pick'
  return key === 'Escape' ? 'close' : nextMenuIndex(current, count, key)
}

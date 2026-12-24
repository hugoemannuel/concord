import { nextMenuIndex } from '../../../shared/lib/menuNav'

/** Tecla com a lista de um bot aberta: item a destacar, escolher, ou nada com ela (o Esc é do painel). */
export function selectKeyAction(key: string, current: number, count: number): number | 'pick' | null {
  return key === 'Enter' || key === ' ' ? 'pick' : nextMenuIndex(current, count, key)
}

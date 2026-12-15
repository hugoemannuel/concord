import { fetchOverview, type Overview } from '../api/admin'
import { useLoad, type LoadState } from './useLoad'

/** Os números da visão geral (o servidor guarda 30 s em cache). */
export function useOverview(): { state: LoadState<Overview>; busy: boolean; reload: () => void } {
  return useLoad(fetchOverview, 'visao-geral')
}

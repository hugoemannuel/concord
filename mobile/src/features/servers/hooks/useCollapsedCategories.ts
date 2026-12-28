import { useAuthStore } from '../../auth/store/authStore'
import { collapsedCategoriesPref } from '../store/collapsedCategoriesPref'

/** As categorias que esta pessoa recolheu neste servidor (fica guardado neste aparelho). */
export function useCollapsedCategories(serverId: string | undefined) {
  const userId = useAuthStore((s) => s.user?.id)
  const ids = collapsedCategoriesPref.useValue(userId, serverId)
  const save = (next: string[]): void => {
    if (userId && serverId) collapsedCategoriesPref.set(userId, serverId, next)
  }
  return {
    ids,
    isCollapsed: (id: string): boolean => ids.includes(id),
    toggle: (id: string): void => save(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]),
    collapseAll: (all: string[]): void => save(all),
    /** Um canal foi parar numa categoria recolhida: abre, para mostrar onde ele ficou. */
    expand: (id: string): void => {
      if (ids.includes(id)) save(ids.filter((other) => other !== id))
    }
  }
}

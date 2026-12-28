import { useRouter } from 'expo-router'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { ChannelCategory } from '../../api/channels'
import { useCollapsedCategories } from '../../hooks/useCollapsedCategories'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServersStore } from '../../store/serversStore'
import { CategoryMoveItems, OrganizeItem } from './MoveItems'

interface CategoryMenuSheetProps {
  serverId: string
  category: ChannelCategory
  canManage: boolean
  canManageRoles: boolean
}

/** Recolher esta categoria ou todas: vale para qualquer membro, só neste aparelho. */
function CollapseItems({ serverId, category }: Pick<CategoryMenuSheetProps, 'serverId' | 'category'>) {
  const { isCollapsed, toggle, collapseAll } = useCollapsedCategories(serverId)
  const { close } = useChannelEditorStore.getState()
  const collapsed = isCollapsed(category.id)
  const closing = (action: () => void) => () => {
    close()
    action()
  }
  const all = (): void => collapseAll((useServersStore.getState().layoutByServer[serverId]?.categories ?? []).map((c) => c.id))
  return (
    <>
      <MenuItem icon={collapsed ? 'chevron-down' : 'chevron-forward'} label={collapsed ? 'Expandir categoria' : 'Recolher categoria'} onPress={closing(() => toggle(category.id))} />
      <MenuItem icon="contract-outline" label="Recolher todas as categorias" onPress={closing(all)} />
    </>
  )
}

function ManageItems({ serverId, category, canManageRoles }: Omit<CategoryMenuSheetProps, 'canManage'>) {
  const { open, close } = useChannelEditorStore.getState()
  const router = useRouter()
  const openPermissions = (): void => {
    close()
    router.push(`/servidor/${serverId}/permissoes/categoria/${category.id}`)
  }
  return (
    <>
      <MenuItem icon="add" label="Criar canal" onPress={() => open({ kind: 'create-channel', serverId, categoryId: category.id })} />
      <CategoryMoveItems serverId={serverId} categoryId={category.id} />
      <OrganizeItem serverId={serverId} />
      <MenuItem icon="pencil-outline" label="Editar categoria" onPress={() => open({ kind: 'edit-category', serverId, category })} />
      {canManageRoles ? <MenuItem icon="lock-closed-outline" label="Permissões da categoria" onPress={openPermissions} /> : null}
      <MenuItem icon="trash-outline" label="Excluir categoria" tone="danger" onPress={() => open({ kind: 'delete-category', serverId, category })} />
    </>
  )
}

/** Segurar o título de uma categoria: recolher; e, para quem gerencia canais, criar canal nela, mover, editar e excluir. */
export function CategoryMenuSheet({ canManage, ...rest }: CategoryMenuSheetProps) {
  const close = useChannelEditorStore((s) => s.close)
  return (
    <ModalSheet title={rest.category.name} onClose={close}>
      <MenuList>
        <CollapseItems serverId={rest.serverId} category={rest.category} />
        {canManage ? <ManageItems {...rest} /> : null}
      </MenuList>
    </ModalSheet>
  )
}

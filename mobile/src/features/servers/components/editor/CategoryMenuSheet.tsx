import { useRouter } from 'expo-router'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { ChannelCategory } from '../../api/channels'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { CategoryMoveItems } from './MoveItems'

/** Segurar o título de uma categoria (quem gerencia canais): criar canal nela, editar e excluir. */
export function CategoryMenuSheet({ serverId, category, canManageRoles }: { serverId: string; category: ChannelCategory; canManageRoles: boolean }) {
  const { open, close } = useChannelEditorStore.getState()
  const router = useRouter()
  const openPermissions = (): void => {
    close()
    router.push(`/servidor/${serverId}/permissoes/categoria/${category.id}`)
  }
  return (
    <ModalSheet title={category.name} onClose={close}>
      <MenuList>
        <MenuItem icon="add" label="Criar canal" onPress={() => open({ kind: 'create-channel', serverId, categoryId: category.id })} />
        <CategoryMoveItems serverId={serverId} categoryId={category.id} />
        <MenuItem icon="pencil-outline" label="Editar categoria" onPress={() => open({ kind: 'edit-category', serverId, category })} />
        {canManageRoles ? <MenuItem icon="lock-closed-outline" label="Permissões da categoria" onPress={openPermissions} /> : null}
        <MenuItem icon="trash-outline" label="Excluir categoria" tone="danger" onPress={() => open({ kind: 'delete-category', serverId, category })} />
      </MenuList>
    </ModalSheet>
  )
}

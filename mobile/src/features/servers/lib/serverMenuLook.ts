import type { MenuIcon } from '../../../shared/ui/MenuItem'
import type { ServerMenuItem } from './serverMenu'

interface ServerMenuLook {
  label: string
  icon: MenuIcon
  tone?: 'brand' | 'danger'
}

/** Texto, ícone e cor de cada item (os dois menus do servidor usam esta tabela; os textos são os do desktop). */
export const SERVER_MENU_LOOK: Record<Exclude<ServerMenuItem, 'mute' | 'hideMuted' | 'moveTo'>, ServerMenuLook> = {
  markRead: { label: 'Marcar como lido', icon: 'checkmark' },
  invite: { label: 'Convidar pessoas', icon: 'person-add-outline', tone: 'brand' },
  publishMatch: { label: 'Publicar partida', icon: 'game-controller-outline' },
  notifications: { label: 'Notificações do servidor', icon: 'notifications-outline' },
  settings: { label: 'Configurações do servidor', icon: 'settings-outline' },
  level: { label: 'Nível do servidor', icon: 'star-outline' },
  profile: { label: 'Perfil do servidor', icon: 'image-outline' },
  nickname: { label: 'Alterar apelido', icon: 'pencil-outline' },
  memberProfile: { label: 'Editar perfil do servidor', icon: 'person-circle-outline' },
  createChannel: { label: 'Criar canal', icon: 'add' },
  createCategory: { label: 'Criar categoria', icon: 'folder-outline' },
  events: { label: 'Eventos', icon: 'calendar-outline' },
  boasVindas: { label: 'Regras e respostas', icon: 'flag-outline' },
  report: { label: 'Denunciar servidor', icon: 'flag-outline', tone: 'danger' },
  leave: { label: 'Sair do servidor', icon: 'exit-outline', tone: 'danger' },
  delete: { label: 'Deletar servidor', icon: 'trash-outline', tone: 'danger' }
}

import { visibleServerSections, type ServerSettingsSection, type ServerSettingsSectionId } from './serverSettingsNav'

/** As seções das configurações do servidor que o app já tem (as outras, por ora, só no desktop). */
export const APP_SERVER_SECTIONS: readonly ServerSettingsSectionId[] = ['overview', 'tag', 'look', 'invites', 'welcome', 'emojis', 'stickers', 'sounds', 'roles', 'members', 'bans', 'join-requests', 'reports', 'audit', 'stats', 'events', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level']

/** As seções que a pessoa vê no app: as permitidas pelas permissões e que o app já tem. */
export function appServerSections(perms: number, isOwner: boolean, canConfigureEvents = false): ServerSettingsSection[] {
  return visibleServerSections(perms, isOwner, canConfigureEvents).filter((s) => APP_SERVER_SECTIONS.includes(s.id))
}

/** A seção pedida, se a pessoa pode abrir no app. */
export function findAppServerSection(perms: number, isOwner: boolean, id: string | undefined, canConfigureEvents = false): ServerSettingsSection | undefined {
  return appServerSections(perms, isOwner, canConfigureEvents).find((s) => s.id === id)
}

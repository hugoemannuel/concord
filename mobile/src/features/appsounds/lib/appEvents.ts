import { SOUND_EVENT_GROUPS, type SoundEvent, type SoundEventGroup } from './events'

/** O que o app não toca por aqui: mensagem e menção são notificações do Android, com o som delas. */
const NOT_PLAYED: ReadonlySet<SoundEvent> = new Set(['message', 'mention', 'update', 'lock', 'unlock', 'liveJoin'])

/** Os eventos que a pessoa ajusta no app; os outros continuam como ela deixou no desktop. */
export const APP_SOUND_GROUPS: SoundEventGroup[] = SOUND_EVENT_GROUPS.map((group) => ({ ...group, events: group.events.filter((e) => !NOT_PLAYED.has(e.id)) })).filter((group) => group.events.length > 0)

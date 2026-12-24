import { NAME_CHARS_MESSAGE, nameCharsError } from '../../profile/lib/nameChars'
import { charCount, MAX_BIO, MAX_DISPLAY_NAME, type MediaChange } from '../../profile/lib/profileValidation'
import type { Bot, BotImage, BotPatch } from '../api/bots'

// O perfil do bot em edição. Os limites são os do servidor (internal/botapp).

export const MAX_BOT_DESCRIPTION = 400

export interface BotDraft {
  name: string
  description: string
  bio: string
  accent_color: string | null
  avatar: MediaChange
  banner: MediaChange
}

export type BotDraftErrors = Partial<Record<'name' | 'description' | 'bio', string>>

export function draftOf(bot: Bot): BotDraft {
  return {
    name: bot.name,
    description: bot.description,
    bio: bot.bio,
    accent_color: bot.accent_color,
    avatar: { kind: 'keep' },
    banner: { kind: 'keep' }
  }
}

/** O problema do nome, ou null. */
export function botNameError(raw: string): string | null {
  const name = raw.trim()
  if (!name) return 'Dê um nome ao bot.'
  if (charCount(name) > MAX_DISPLAY_NAME) return `Até ${MAX_DISPLAY_NAME} letras.`
  return nameCharsError(name) ? NAME_CHARS_MESSAGE : null
}

const tooLong = (text: string, max: number): string | null =>
  charCount(text.trim()) > max ? `Até ${max} letras.` : null

export function draftErrors(draft: BotDraft): BotDraftErrors {
  const found: [keyof BotDraftErrors, string | null][] = [
    ['name', botNameError(draft.name)],
    ['description', tooLong(draft.description, MAX_BOT_DESCRIPTION)],
    ['bio', tooLong(draft.bio, MAX_BIO)]
  ]
  return Object.fromEntries(found.filter(([, error]) => error !== null))
}

/** Só os textos e a cor que mudaram. */
export function patchOf(bot: Bot, draft: BotDraft): BotPatch {
  const next: BotPatch = {
    name: draft.name.trim(),
    description: draft.description.trim(),
    bio: draft.bio.trim(),
    accent_color: draft.accent_color ?? ''
  }
  const saved: BotPatch = { ...draftOf(bot), accent_color: bot.accent_color ?? '' }
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => saved[key as keyof BotPatch] !== value))
}

export function isDirty(bot: Bot, draft: BotDraft): boolean {
  return Object.keys(patchOf(bot, draft)).length > 0 || draft.avatar.kind !== 'keep' || draft.banner.kind !== 'keep'
}

export interface SaveBotApi {
  update: (botId: string, patch: BotPatch) => Promise<Bot>
  upload: (botId: string, kind: BotImage, file: Blob, staticFrame?: Blob) => Promise<Bot>
  removeImage: (botId: string, kind: BotImage) => Promise<Bot>
}

/**
 * Salva o que mudou, um pedido de cada vez, e devolve a ficha mais nova. `onStep`
 * recebe a ficha a cada pedido: se o próximo falhar, o que já valeu fica na tela.
 */
export async function saveDraft(
  bot: Bot,
  draft: BotDraft,
  api: SaveBotApi,
  onStep: (bot: Bot) => void
): Promise<Bot> {
  const patch = patchOf(bot, draft)
  let saved = bot
  const keep = (next: Bot): void => {
    saved = next
    onStep(next)
  }
  if (Object.keys(patch).length > 0) keep(await api.update(bot.id, patch))
  for (const kind of ['avatar', 'banner'] as const) {
    const change = draft[kind]
    if (change.kind === 'set') keep(await api.upload(bot.id, kind, change.file, change.staticFrame))
    if (change.kind === 'remove') keep(await api.removeImage(bot.id, kind))
  }
  return saved
}

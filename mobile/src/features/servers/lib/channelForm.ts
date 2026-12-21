// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/channelForm.ts): mantenha os dois iguais.
// Criar e editar canal (formulário da barra de canais). Sem React: quem chama
// passa as ações do servidor.
import type { Channel, ChannelType, CreateChannelOptions, UpdateChannelInput } from '../api/channels'

export interface ChannelFormInput {
  serverId: string
  /** Já no formato do servidor (channelSlug). */
  name: string
  editing: Channel | null
  type: ChannelType
  private: boolean
  roleIds: string[]
  categoryId?: string
  /** Modo lento escolhido ao editar (segundos; 0 = desligado). */
  slowmodeSeconds?: number
  /** Prazo das mensagens temporárias ao editar (segundos; 0 = desativadas). */
  disappearingSeconds?: number
  allowViewOnce?: boolean
  /** Limite de pessoas do canal de voz (0 = sem limite). */
  userLimit?: number
  /** Canal 18+. */
  ageRestricted?: boolean
}

export interface ChannelFormApi {
  create: (
    serverId: string,
    name: string,
    type: ChannelType,
    opts: CreateChannelOptions
  ) => Promise<unknown>
  update: (serverId: string, channelId: string, input: UpdateChannelInput) => Promise<unknown>
  /** Recarrega os canais do servidor para as não lidas (chatStore). */
  refresh: (serverId: string) => void
}

/** Prazo temporário e visualização única do canal (0 = prazo desativado). */
export interface TemporarySettings {
  disappearingSeconds: number
  allowViewOnce: boolean
}

/** Valores do Editar canal: os do canal (visualização única nasce ligada). */
export function temporaryDefaults(editing: Channel | null): TemporarySettings {
  return {
    disappearingSeconds: editing?.disappearing_seconds ?? 0,
    allowViewOnce: editing?.allow_view_once ?? true
  }
}

/** Limite de pessoas do canal (0 = sem limite) e se ele é 18+. */
export interface ChannelRules {
  userLimit: number
  ageRestricted: boolean
}

/** Valores iniciais: os do canal; canal novo nasce sem limite e aberto a todos. */
export function rulesDefaults(editing: Channel | null): ChannelRules {
  return { userLimit: editing?.user_limit ?? 0, ageRestricted: editing?.age_restricted ?? false }
}

/** O limite só vai no canal de voz (o servidor recusa num de texto). */
function userLimitOf(input: ChannelFormInput): number | undefined {
  return (input.editing?.type ?? input.type) === 'voice' ? input.userLimit : undefined
}

/** Dá para enviar: tem nome, não está salvando e há servidor aberto. */
export function canSubmitChannel(name: string, saving: boolean, serverId: string): boolean {
  return name !== '' && !saving && serverId !== ''
}

/** Cria ou edita o canal; devolve o aviso de sucesso. */
export async function saveChannel(input: ChannelFormInput, api: ChannelFormApi): Promise<string> {
  if (input.editing) {
    await api.update(input.serverId, input.editing.id, {
      name: input.name,
      slowmode_seconds: input.slowmodeSeconds,
      disappearing_seconds: input.disappearingSeconds,
      allow_view_once: input.allowViewOnce,
      user_limit: userLimitOf(input),
      age_restricted: input.ageRestricted
    })
    api.refresh(input.serverId)
    return 'Canal atualizado!'
  }
  await api.create(input.serverId, input.name, input.type, createOptions(input))
  api.refresh(input.serverId)
  return CREATED[input.type](input.name)
}

const CREATED: Record<ChannelType, (name: string) => string> = {
  text: (name) => `Canal #${name} criado!`,
  voice: (name) => `Canal de voz ${name} criado!`,
  forum: (name) => `Fórum ${name} criado!`
}

/** Só o que foi escolhido: o que está no padrão nem vai no pedido. */
function createOptions(input: ChannelFormInput): CreateChannelOptions {
  const userLimit = userLimitOf(input)
  return {
    private: input.private,
    roleIds: input.roleIds,
    ...(input.categoryId ? { categoryId: input.categoryId } : {}),
    ...(userLimit ? { userLimit } : {}),
    ...(input.ageRestricted ? { ageRestricted: true } : {})
  }
}

/** Marca ou desmarca um cargo na lista de quem vê o canal privado. */
export function toggleRole(roleIds: string[], roleId: string, checked: boolean): string[] {
  return checked ? [...roleIds, roleId] : roleIds.filter((id) => id !== roleId)
}

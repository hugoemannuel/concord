import type { ComponentType } from 'react'

export interface AnnouncementContentProps {
  /** Fechou (Entendi, X, voltar ou toque fora). */
  onClose(): void
  /** Fechou indo para uma rota do app (ex.: o rank). */
  onOpen(route: string): void
}

/** O estado do app que as condições dos anúncios leem. */
export interface AnnouncementContext {
  /** O tema de Natal está em uso (ADR 0101). */
  natalOn: boolean
  /** Há uma campanha de apoio aberta. */
  apoioOpen: boolean
  /** A Retrospectiva do ano está aberta para todos (ADR 0125). */
  retrospectivaOpen: boolean
  /** Quando a conta foi criada (ISO); sem ela, nenhum anúncio é escondido pela data. */
  accountCreatedAt?: string
  /** Falta convidar esta conta a mostrar o jogo e a música deste celular (ADR 0164). */
  phoneActivity?: boolean
}

export interface Announcement {
  /** Estável e único: é o que fica gravado como visto. Nunca reaproveite um id. */
  id: string
  Content: ComponentType<AnnouncementContentProps>
  /** Só aparece enquanto valer; sem ela, sempre. */
  available?: (ctx: AnnouncementContext) => boolean
  /** Desde quando é novidade, "AAAA-MM-DD" em Brasília: conta criada nesse dia ou depois nunca vê. Sem ela, todo mundo vê. */
  news?: string
  /** Quem sabe se já foi visto é a feature, pelo `available`; a lista de vistos, que é do aparelho, não o esconde. */
  ownSeen?: true
}

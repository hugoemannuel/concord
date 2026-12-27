import type { ComponentType } from 'react'

export interface AnnouncementContentProps {
  /** Fechou (Entendi, X, Esc ou clique fora). */
  onClose(): void
  /** Fechou indo para uma tela do app (ex.: o rank). */
  onOpen(path: string): void
}

/** O que as condições dos anúncios podem olhar (useAnnouncementContext). */
export interface AnnouncementContext {
  /** A campanha de apoio está aberta para doações. */
  apoioOpen: boolean
  /** O tema de Natal está ligado pela temporada, por cima do tema da pessoa. */
  natalOn: boolean
  /** A retrospectiva do ano abriu para todos (ADR 0125). */
  retrospectivaOpen?: boolean
  /** Quando a conta foi criada; sem isto, nenhum anúncio é escondido pela data. */
  accountCreatedAt?: string
}

export interface Announcement {
  /** Estável e único: é o que fica gravado como visto. Nunca reaproveite um id. */
  id: string
  Content: ComponentType<AnnouncementContentProps>
  /** Só aparece quando vale (sem isto, sempre). Fora da condição, fica pendente. */
  available?: (ctx: AnnouncementContext) => boolean
  /**
   * O dia (AAAA-MM-DD, em Brasília) em que virou novidade. Conta criada nesse
   * dia ou depois nunca vê: para ela sempre foi assim. Sem isto, todos veem.
   */
  news?: string
}

import type { ComponentType } from 'react'

export interface AnnouncementContentProps {
  /** Fechou (Entendi, X, voltar ou toque fora). */
  onClose(): void
  /** Fechou indo para uma rota do app (ex.: o rank). */
  onOpen(route: string): void
}

export interface Announcement {
  /** Estável e único: é o que fica gravado como visto. Nunca reaproveite um id. */
  id: string
  Content: ComponentType<AnnouncementContentProps>
}

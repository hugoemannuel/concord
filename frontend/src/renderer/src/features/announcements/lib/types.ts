import type { ComponentType } from 'react'

export interface AnnouncementContentProps {
  /** Fechou (Entendi, X, Esc ou clique fora). */
  onClose(): void
  /** Fechou indo para uma tela do app (ex.: o rank). */
  onOpen(path: string): void
}

export interface Announcement {
  /** Estável e único: é o que fica gravado como visto. Nunca reaproveite um id. */
  id: string
  Content: ComponentType<AnnouncementContentProps>
}

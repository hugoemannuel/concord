// Seções da tela de Configurações no celular: lista de seções que abre uma seção por vez, como no Discord
// mobile e na versão web em tela pequena. Porte do settingsNav do desktop, só com o que vale no celular
// (atalhos e vídeo/fundo de câmera ficam no desktop; "Aplicativo" aqui é a versão e a atualização do APK).

export type SettingsSectionId = 'account' | 'creditos' | 'games' | 'profiles' | 'privacy' | 'plugins' | 'bots' | 'appearance' | 'voice' | 'notifications' | 'app'

export interface SettingsSection {
  id: SettingsSectionId
  label: string
  group: 'user' | 'app'
}

export const SETTINGS_GROUPS: { id: SettingsSection['group']; label: string }[] = [
  { id: 'user', label: 'Configurações de usuário' },
  { id: 'app', label: 'Configurações do aplicativo' }
]

export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'account', label: 'Minha conta', group: 'user' },
  { id: 'creditos', label: 'Pontos', group: 'user' },
  { id: 'games', label: 'Contas de jogo', group: 'user' },
  { id: 'profiles', label: 'Perfis', group: 'user' },
  { id: 'privacy', label: 'Privacidade e segurança', group: 'user' },
  { id: 'plugins', label: 'Plugins', group: 'user' },
  { id: 'bots', label: 'Bots e API', group: 'user' },
  { id: 'appearance', label: 'Aparência', group: 'app' },
  { id: 'voice', label: 'Voz e áudio', group: 'app' },
  { id: 'notifications', label: 'Notificações', group: 'app' },
  { id: 'app', label: 'Aplicativo', group: 'app' }
]

export function findSection(id: string | undefined): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((s) => s.id === id)
}

/** Seções de cada grupo, na ordem (sem as escondidas); grupo sem seção não aparece. */
export function groupedSections(hidden: ReadonlySet<SettingsSectionId> = new Set()): { id: string; label: string; sections: SettingsSection[] }[] {
  return SETTINGS_GROUPS.map((g) => ({ ...g, sections: SETTINGS_SECTIONS.filter((s) => s.group === g.id && !hidden.has(s.id)) })).filter((g) => g.sections.length > 0)
}

import { APP_ICON_IDS, type AppIconId } from '../../../../../shared/appIcons'

// Nome e desenho de cada ícone do app (Configurações → Aparência). Os arquivos
// saem de scripts/generate-app-icons.

const LABELS: Record<AppIconId, string> = {
  padrao: 'Salinha',
  noite: 'Noite',
  estrelado: 'Céu estrelado',
  'por-do-sol': 'Pôr do sol',
  dourado: 'Dourado',
  gibi: 'Gibi',
  papel: 'Papel',
  floresta: 'Floresta',
  oceano: 'Oceano',
  'algodao-doce': 'Algodão-doce',
  neon: 'Neon'
}

// no-inline: arquivo à parte, para as imagens não irem junto no JS que abre o app.
const svgs = import.meta.glob<string>('../../../assets/app-icons/*.svg', {
  eager: true,
  query: '?no-inline',
  import: 'default'
})
const pngs = import.meta.glob<string>('../../../assets/app-icons/*-32.png', {
  eager: true,
  query: '?no-inline',
  import: 'default'
})

export interface AppIconOption {
  id: AppIconId
  label: string
  svg: string
  /** 32 px, para o navegador que não aceita favicon em SVG. */
  png: string
}

export const APP_ICONS: AppIconOption[] = APP_ICON_IDS.map((id) => ({
  id,
  label: LABELS[id],
  svg: svgs[`../../../assets/app-icons/${id}.svg`],
  png: pngs[`../../../assets/app-icons/${id}-32.png`]
}))

const LIMITS: Record<string, string> = {
  win32:
    'Muda na janela, na barra de tarefas e na bandeja. O atalho fixado na barra, o do Menu Iniciar e o instalador continuam com o ícone de sempre.',
  linux:
    'Muda na janela e na bandeja. Alguns sistemas, como o GNOME, mostram na barra o ícone do atalho instalado, que não muda.',
  darwin: 'Neste sistema o ícone do Dock não muda.'
}

/** O que muda e o que não muda, por sistema (undefined = navegador). */
export function appIconLimits(platform: string | undefined): string {
  if (!platform) return 'Muda o ícone desta aba. O dos favoritos ou de um atalho que você já criou não muda.'
  return LIMITS[platform] ?? LIMITS.linux
}

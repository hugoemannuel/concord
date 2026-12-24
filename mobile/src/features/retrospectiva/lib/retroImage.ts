import * as Clipboard from 'expo-clipboard'
import { Directory, File, Paths } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'
import type { ImageAction } from './retroPage'

const PNG = 'image/png'
const filename = (year: number): string => `retrospectiva-salinha-${year}.png`

/** A pessoa escolhe a pasta no seletor do Android; null = desistiu. */
const pickFolder = (): Promise<Directory | null> => Directory.pickDirectoryAsync().catch(() => null)

async function save(png: string, year: number): Promise<boolean> {
  const folder = await pickFolder()
  if (!folder) return false
  folder.createFile(filename(year), PNG).write(png, { encoding: 'base64' })
  return true
}

async function share(png: string, year: number): Promise<boolean> {
  const file = new File(Paths.cache, filename(year))
  file.create({ overwrite: true })
  file.write(png, { encoding: 'base64' })
  await shareAsync(file.uri, { mimeType: PNG })
  return true
}

/** Faz o que a página pediu com o cartão; false = a pessoa desistiu (não é erro). */
export function runImageAction(action: ImageAction, png: string, year: number): Promise<boolean> {
  if (action === 'copy') return Clipboard.setImageAsync(png).then(() => true)
  return action === 'save' ? save(png, year) : share(png, year)
}

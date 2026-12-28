import type { PickerServer } from '../../emojis/lib/pickerSections'

// Os sons padrão da Salinha (docs/adr/0146-sons-padrao-na-mesa.md): qualquer
// pessoa toca em qualquer servidor. O servidor os manda como mais um grupo da
// lista, com este id no lugar do servidor.
export const DEFAULT_SOUNDS_SERVER: PickerServer = { id: 'salinha', name: 'Salinha' }

export const isDefaultSounds = (server: PickerServer | undefined): boolean => server?.id === DEFAULT_SOUNDS_SERVER.id

import { useEffect, useId, useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import { SearchField } from '../../../shared/ui/SearchField'
import { TabBar } from '../../../shared/ui/TabBar'
import EmojisTab from '../../chat/components/EmojisTab'
import StickersTab from '../../chat/components/StickersTab'
import { useStickerPackStore } from '../../chat/store/stickerPackStore'
import { useStickerStore } from '../../chat/store/stickerStore'
import { emojiPicture, stickerPicture, type PickedPicture } from '../lib/pictures'

const TABS = [
  { id: 'stickers', label: 'Figurinhas', placeholder: 'Filtrar figurinhas…' },
  { id: 'emojis', label: 'Emojis', placeholder: 'Buscar emoji…' }
]

/** As figurinhas e os emojis que a pessoa já tem, para pôr por cima da foto. */
function PicturePicker({
  onPick,
  onClose
}: {
  onPick: (picture: Promise<PickedPicture>) => void
  onClose: () => void
}): React.JSX.Element {
  const [tab, setTab] = useState(TABS[0])
  const [search, setSearch] = useState('')
  const loadStickers = useStickerStore((s) => s.loadMine)
  const loadPacks = useStickerPackStore((s) => s.load)
  const id = useId()
  useEffect(() => {
    void loadStickers()
    void loadPacks()
  }, [loadStickers, loadPacks])
  const change = (next: string): void => {
    setTab(TABS.find((t) => t.id === next) ?? TABS[0])
    setSearch('')
  }
  return (
    <Modal open title="Figurinhas e emojis" onClose={onClose}>
      <div className="flex h-[min(28rem,60dvh)] flex-col gap-2">
        <TabBar tabs={TABS} active={tab.id} onSelect={change} panelId={id} tabId={(t) => `${id}-${t}`} label="Figurinhas e emojis" />
        <SearchField value={search} onChange={setSearch} placeholder={tab.placeholder} />
        <div id={id} role="tabpanel" aria-labelledby={`${id}-${tab.id}`} className="flex min-h-0 flex-1 flex-col">
          {tab.id === 'stickers' ? (
            <StickersTab search={search} onSelectSticker={(sticker) => onPick(stickerPicture(sticker))} />
          ) : (
            <EmojisTab search={search} onAdd={() => {}} onSelect={(emoji) => onPick(emojiPicture(emoji))} />
          )}
        </div>
      </div>
    </Modal>
  )
}

export default PicturePicker

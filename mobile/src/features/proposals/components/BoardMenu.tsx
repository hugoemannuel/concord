import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useProposalStore } from '../store/proposalStore'
import { GithubUsernameSheet } from './GithubUsernameSheet'

interface BoardMenuProps {
  showRejected: boolean
  onToggleRejected: () => void
  onOpenChangelog: () => void
}

/** Ações do quadro no "…" do topo: recusadas, novidades e o usuário do GitHub (time tech). */
export function BoardMenu({ showRejected, onToggleRejected, onOpenChangelog }: BoardMenuProps) {
  const isTech = useProposalStore((s) => s.isTech)
  const login = useProposalStore((s) => s.githubUsername)
  const rejected = useProposalStore((s) => s.proposals.filter((p) => p.status === 'rejected').length)
  const [open, setOpen] = useState<'menu' | 'github' | null>(null)
  const run = (action: () => void) => () => {
    setOpen(null)
    action()
  }
  return (
    <>
      <IconButton icon="ellipsis-vertical" label="Mais opções" onPress={() => setOpen('menu')} />
      {open === 'menu' ? (
        <ModalSheet title="Propostas" onClose={() => setOpen(null)}>
          <MenuList label="Propostas">
            <MenuItem icon={showRejected ? 'eye-off-outline' : 'eye-outline'} label={showRejected ? 'Ocultar recusadas' : `Ver recusadas (${rejected})`} onPress={run(onToggleRejected)} />
            <MenuItem icon="sparkles-outline" label="Novidades" onPress={run(onOpenChangelog)} />
            {isTech ? <MenuItem icon="logo-github" label={login ? `GitHub: @${login}` : 'Informar GitHub'} onPress={() => setOpen('github')} /> : null}
          </MenuList>
        </ModalSheet>
      ) : null}
      {open === 'github' ? <GithubUsernameSheet onClose={() => setOpen(null)} /> : null}
    </>
  )
}

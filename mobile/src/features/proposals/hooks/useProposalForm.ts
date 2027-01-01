import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Proposal } from '../api/proposals'
import { saveProposalError } from '../lib/proposalErrors'
import { formChanged } from '../lib/proposalDraft'
import { useProposalStore } from '../store/proposalStore'
import { useProposalImages } from './useProposalImages'

const MIN_TITLE = 3

/** O rascunho da proposta nova (ou da que está sendo editada) e o salvar. */
export function useProposalForm(proposal: Proposal | undefined, onDone: () => void) {
  const [title, setTitle] = useState(proposal?.title ?? '')
  const [description, setDescription] = useState(proposal?.description ?? '')
  const [saving, setSaving] = useState(false)
  const images = useProposalImages(proposal?.images)
  const ready = title.trim().length >= MIN_TITLE && !images.uploading && !saving

  const save = async (): Promise<string> => {
    const store = useProposalStore.getState()
    if (proposal) {
      await store.update(proposal.id, title.trim(), description.trim(), images.ids)
      return 'Proposta atualizada.'
    }
    await store.create(title.trim(), description.trim(), images.ids)
    return 'Proposta criada! A votação dura 7 dias.'
  }

  const submit = async (): Promise<void> => {
    if (!ready) return
    setSaving(true)
    try {
      showToast(await save())
      onDone()
    } catch (err) {
      showToast(saveProposalError(err, Boolean(proposal)), 'error')
    } finally {
      setSaving(false)
    }
  }

  const dirty = formChanged(proposal, { title, description, images: images.drafts.map((d) => d.key) })
  return { title, setTitle, description, setDescription, images, saving, ready, dirty, submit }
}

/** O que o botão de salvar diz em cada momento. */
export function submitLabel({ editing, saving, uploading }: { editing: boolean; saving: boolean; uploading: boolean }): string {
  if (saving) return editing ? 'Salvando...' : 'Criando...'
  if (uploading) return 'Enviando imagens...'
  return editing ? 'Salvar' : 'Criar proposta'
}

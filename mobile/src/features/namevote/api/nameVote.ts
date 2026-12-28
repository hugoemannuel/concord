import { ApiError, request } from '../../../shared/api/client'

// Adaptado do desktop (frontend/.../features/namevote/api/nameVote.ts).

/** Backend: internal/namevote. */
export interface NameOption {
  id: string
  name: string
  author_username: string
  votes: number
  created_at: string
}

/** Contagem que todo mundo vê (também o payload do WS name_vote:update). */
export interface NameTally {
  ends_at: string
  closed: boolean
  options: NameOption[]
  total: number
}

export interface NameVoteView extends NameTally {
  my_vote: string | null
  my_suggestions: number
  can_moderate: boolean
}

export type SuggestOutcome = 'added' | 'voted_existing'

export interface SuggestResult {
  outcome: SuggestOutcome
  option_id: string
  view: NameVoteView
}

export const NAME_VOTE_EVENT = 'name_vote:update'

/** A votação aberta (ou já fechada); null quando não há votação ligada. */
export async function fetchNameVote(): Promise<NameVoteView | null> {
  try {
    return await request<NameVoteView>('/name-vote')
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

export function suggestName(name: string): Promise<SuggestResult> {
  return request<SuggestResult>('/name-vote/suggestions', { method: 'POST', body: JSON.stringify({ name }) })
}

export function voteName(suggestionId: string): Promise<NameVoteView> {
  return request<NameVoteView>('/name-vote/vote', {
    method: 'PUT',
    body: JSON.stringify({ suggestion_id: suggestionId })
  })
}

export function unvoteName(): Promise<NameVoteView> {
  return request<NameVoteView>('/name-vote/vote', { method: 'DELETE' })
}

/** Só o time tech (o servidor confere). */
export function removeName(suggestionId: string): Promise<NameVoteView> {
  return request<NameVoteView>(`/name-vote/suggestions/${encodeURIComponent(suggestionId)}`, { method: 'DELETE' })
}

/** Pede ao Salinha Bot o convite na DM (o servidor manda uma vez, a quem não participou). */
export async function requestNameVoteInvite(): Promise<void> {
  await request<void>('/name-vote/invite', { method: 'POST' })
}

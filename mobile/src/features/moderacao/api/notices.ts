import { request } from '../../../shared/api/client'

/** O aviso do time como a pessoa avisada o recebe (backend: moderacao.NoticeView, ADR 0132). */
export interface NoticeView {
  id: string
  rule: string
  items: string[]
  text: string
  deadline: string
  explanation: string
  can_explain: boolean
  closed: boolean
}

export const fetchNotice = (id: string): Promise<NoticeView> => request<NoticeView>(`/moderation-notices/${id}`)

export const sendExplanation = (id: string, text: string): Promise<NoticeView> =>
  request<NoticeView>(`/moderation-notices/${id}/explanation`, { method: 'POST', body: JSON.stringify({ text }) })

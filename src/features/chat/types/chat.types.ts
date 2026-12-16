export type PreviewMessage = {
  id: number
  text: string
  createdAt: number
}

export type Conversation = {
  draft: string
  messages: PreviewMessage[]
}

export type ChatStore = {
  threads: Record<string, Conversation>
  setDraft: (contactId: string, draft: string) => void
  sendMessage: (contactId: string) => void
}

export const EMPTY_CONVERSATION: Conversation = {
  draft: '',
  messages: [],
}

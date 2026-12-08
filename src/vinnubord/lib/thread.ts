import type { Action, Comment, Participant } from './types'

// Longest message the reader lets a person write in an action.
export const THREAD_MAX = 4000

export function serviceIdOf(participants: Pick<Participant, 'user_id' | 'is_service'>[]): string | null {
  return participants.find((p) => p.is_service)?.user_id ?? null
}

function byTime(a: Comment, b: Comment): number {
  if (a.created_at !== b.created_at) {
    if (a.created_at === null) return -1
    if (b.created_at === null) return 1
    return a.created_at < b.created_at ? -1 : 1
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

// Every action thread on the board, each in time order. Card and module chat
// (no action_id) is left out.
export function threadsByAction(comments: Comment[]): Map<string, Comment[]> {
  const out = new Map<string, Comment[]>()
  for (const c of comments) {
    if (!c.action_id) continue
    const list = out.get(c.action_id)
    if (list) list.push(c)
    else out.set(c.action_id, [c])
  }
  for (const list of out.values()) list.sort(byTime)
  return out
}

// The messages the reply mark looks at: the whole thread, or what was written after
// the action was last opened again, so an old answer does not light the mark a second time.
function valid(action: Pick<Action, 'reopened_at'>, thread: Comment[]): Comment[] {
  if (!action.reopened_at) return thread
  const from = Date.parse(action.reopened_at)
  return thread.filter((c) => c.created_at !== null && Date.parse(c.created_at) > from)
}

// True when a question was still unanswered at the moment the action was opened
// again. Its answer after the reopen lights the mark (Heimir, 2026-12-08, action 453edc82).
function askedBeforeReopen(action: Pick<Action, 'reopened_at'>, thread: Comment[], serviceId: string | null): boolean {
  if (!action.reopened_at) return false
  const from = Date.parse(action.reopened_at)
  const before = thread.filter((c) => c.created_at !== null && Date.parse(c.created_at) <= from)
  return pendingAsks(action, before, serviceId).length > 0
}

// The questions nobody has answered, oldest first. A question is a message
// with asks by anyone but the service user. A message of the service user
// answers the question its reply_to names and every older one, or every
// question before it when it names none. It does not look at done_at.
// It looks at the whole thread: a question is never dropped by closing the action
// and opening it again (Heimir, 2026-12-07).
export function pendingAsks(_action: Pick<Action, 'reopened_at'>, thread: Comment[], serviceId: string | null): Comment[] {
  let pending: Comment[] = []
  for (const c of thread) {
    if (serviceId !== null && c.user_id === serviceId) {
      if (c.reply_to === null) pending = []
      else {
        const i = pending.findIndex((q) => q.id === c.reply_to)
        if (i !== -1) pending = pending.slice(i + 1)
      }
    } else if (c.asks) {
      pending.push(c)
    }
  }
  return pending
}

// The open action waits on the service user while this is not empty.
export function askOf(
  action: Pick<Action, 'done_at' | 'reopened_at'>,
  thread: Comment[],
  serviceId: string | null,
): Comment[] {
  return action.done_at === null ? pendingAsks(action, thread, serviceId) : []
}

// The service user's answer the owner has not reacted to: the action is open,
// nothing is pending, a question was asked, and the last question or answer is
// an answer. The mark reads the messages after reopened_at (valid), and a question
// still pending at the reopen counts as asked (askedBeforeReopen), so its answer
// after the reopen lights the mark. Pending reads the whole thread (pendingAsks).
// It stands until the owner asks again or closes.
export function replyOf(
  action: Pick<Action, 'done_at' | 'reopened_at'>,
  thread: Comment[],
  serviceId: string | null,
): Comment | null {
  if (action.done_at !== null || serviceId === null) return null
  let asked = askedBeforeReopen(action, thread, serviceId)
  let last: Comment | null = null
  for (const c of valid(action, thread)) {
    if (c.user_id === serviceId) last = c
    else if (c.asks) {
      asked = true
      last = c
    }
  }
  if (!asked || last === null || last.user_id !== serviceId) return null
  return pendingAsks(action, thread, serviceId).length === 0 ? last : null
}

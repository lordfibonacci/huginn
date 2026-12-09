import type { Plan } from './types'

// The order of the plans of one card (spec 2026-12-09-prompt-a-hvert-plan).
// A plan names the plans of its card that must be done before it starts.
// Plans with no order between them may be built in parallel, so the planner
// writes every pair that must not run together as an order. A plan can also
// be stopped with a reason (hold), whatever it needs. Every function
// that takes plans takes the plans of ONE card, in card order, and keeps that
// order. cli/lib/planOrder.mjs is a copy, pinned by cli/lib/parity.test.mjs.

export type PlanState =
  | { kind: 'done' }
  | { kind: 'building' }
  | { kind: 'open' }
  | { kind: 'waiting'; on: string[] }
  | { kind: 'held'; reason: string }
export type OrderLine = { kind: 'one' | 'many' | 'beside'; names: string[] }
export type NeedsProblem = 'unknown' | 'self' | 'cycle'

type Row = Pick<Plan, 'id' | 'name' | 'status' | 'prompt' | 'needs' | 'hold'>

export function hasPrompt(plan: Pick<Plan, 'prompt'>): boolean {
  return typeof plan.prompt === 'string' && plan.prompt.trim() !== ''
}

// The reason a plan is stopped, or null. A blank hold is no hold.
export function holdOf(plan: Pick<Plan, 'hold'>): string | null {
  const reason = typeof plan.hold === 'string' ? plan.hold.trim() : ''
  return reason === '' ? null : reason
}

// "Plan A: aðgangur áhorfenda" is "Plan A", "Plan B2b, gamla fallið" is "Plan B2b".
export function planShort(name: string): string {
  return name.split(/[:,]/)[0].trim() || name.trim()
}

// "A", "A og B", "A, B og C".
export function joinNames(names: string[], and: string): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`
}

// A card uses the order when a plan of it has a prompt, needs another plan or
// is stopped.
export function usesOrder(plans: Row[]): boolean {
  return plans.some((p) => hasPrompt(p) || (p.needs ?? []).length > 0 || holdOf(p) !== null)
}

// A stopped plan is held whatever it needs. A needed id that is no plan of
// the card counts as done (the plan was deleted), and a plan that names
// itself does not block itself.
export function planStates(plans: Row[]): Map<string, PlanState> {
  const out = new Map<string, PlanState>()
  for (const p of plans) {
    if (p.status === 'done' || p.status === 'building') {
      out.set(p.id, { kind: p.status })
      continue
    }
    const reason = holdOf(p)
    if (reason !== null) {
      out.set(p.id, { kind: 'held', reason })
      continue
    }
    const needed = new Set(p.needs ?? [])
    const on = plans.filter((q) => q.id !== p.id && needed.has(q.id) && q.status !== 'done').map((q) => planShort(q.name))
    out.set(p.id, on.length > 0 ? { kind: 'waiting', on } : { kind: 'open' })
  }
  return out
}

export function openPlans<T extends Row>(plans: T[]): T[] {
  const states = planStates(plans)
  return plans.filter((p) => states.get(p.id)?.kind === 'open')
}

// The plan "Halda áfram" copies: the first open one with a prompt, else the
// first one building with a prompt (a session that resumes it).
export function nextPlan<T extends Row>(plans: T[]): T | null {
  return openPlans(plans).find(hasPrompt) ?? plans.find((p) => p.status === 'building' && hasPrompt(p)) ?? null
}

// The line above the plan list, only on a card that uses the order: the open
// plans that have a prompt. An open plan without one is never in the line.
export function orderLine(plans: Row[]): OrderLine | null {
  if (!usesOrder(plans)) return null
  const names = openPlans(plans).filter(hasPrompt).map((p) => planShort(p.name))
  if (names.length === 0) return null
  if (names.length > 1) return { kind: 'many', names }
  return { kind: plans.some((p) => p.status === 'building') ? 'beside' : 'one', names }
}

// Why a needs list is refused, or null. planId is null for a plan that is not
// saved yet, which cannot be in a cycle.
export function needsProblem(planId: string | null, needs: string[], plans: Row[]): NeedsProblem | null {
  const byId = new Map(plans.map((p) => [p.id, p]))
  if (needs.some((id) => !byId.has(id))) return 'unknown'
  if (planId === null) return null
  if (needs.includes(planId)) return 'self'
  const seen = new Set<string>()
  const stack = [...needs]
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (id === planId) return 'cycle'
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...(byId.get(id)?.needs ?? []))
  }
  return null
}

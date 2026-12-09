import { describe, it, expect } from 'vitest'
import { hasPrompt, holdOf, joinNames, needsProblem, nextPlan, openPlans, orderLine, planShort, planStates, usesOrder } from './planOrder'
import type { Plan } from './types'

const plan = (id: string, over: Partial<Plan> = {}): Plan => ({
  id, created_at: null, project_id: 'pr', item_id: 'i1', name: `Plan ${id.toUpperCase()}: efni`, path: null,
  status: 'todo', position: 0, updated_at: '2026-12-09T00:00:00Z', prompt: `Lotuheiti: ${id}`, needs: [], hold: null, ...over,
})

// Áhættumat, round two: C needs A and B, D and E need B and C.
const round = (status: Partial<Record<string, Plan['status']>> = {}): Plan[] => [
  plan('a', { status: status.a ?? 'todo' }),
  plan('b', { status: status.b ?? 'todo' }),
  plan('c', { status: status.c ?? 'todo', needs: ['a', 'b'] }),
  plan('d', { status: status.d ?? 'todo', needs: ['b', 'c'] }),
  plan('e', { status: status.e ?? 'todo', needs: ['b', 'c'] }),
]
const kinds = (plans: Plan[]) => plans.map((p) => planStates(plans).get(p.id)?.kind)

describe('hasPrompt, planShort and joinNames', () => {
  it('a blank prompt is no prompt', () => {
    expect(hasPrompt(plan('a'))).toBe(true)
    expect(hasPrompt(plan('a', { prompt: null }))).toBe(false)
    expect(hasPrompt(plan('a', { prompt: ' \n ' }))).toBe(false)
  })
  it('the short name is the text before the first colon or comma', () => {
    expect(planShort('Plan A: aðgangur áhorfenda')).toBe('Plan A')
    expect(planShort('Plan B2b, gamla samþykktarfallið lagt niður')).toBe('Plan B2b')
    expect(planShort('Plan 4')).toBe('Plan 4')
    expect(planShort(': skrýtið')).toBe(': skrýtið')
  })
  it('joins one, two and three names', () => {
    expect(joinNames([], 'og')).toBe('')
    expect(joinNames(['A'], 'og')).toBe('A')
    expect(joinNames(['A', 'B'], 'og')).toBe('A og B')
    expect(joinNames(['A', 'B', 'C'], 'og')).toBe('A, B og C')
  })
})

describe('planStates', () => {
  it('a todo plan is open when it needs nothing or everything it needs is done', () => {
    expect(kinds(round())).toEqual(['open', 'open', 'waiting', 'waiting', 'waiting'])
    expect(kinds(round({ a: 'done', b: 'done' }))).toEqual(['done', 'done', 'open', 'waiting', 'waiting'])
    expect(kinds(round({ a: 'done', b: 'done', c: 'done' }))).toEqual(['done', 'done', 'done', 'open', 'open'])
  })
  it('a building plan is not done: what needs it waits, by short name in card order', () => {
    const plans = round({ a: 'building', b: 'done' })
    expect(kinds(plans)).toEqual(['building', 'done', 'waiting', 'waiting', 'waiting'])
    expect(planStates(plans).get('c')).toEqual({ kind: 'waiting', on: ['Plan A'] })
    expect(planStates(plans).get('d')).toEqual({ kind: 'waiting', on: ['Plan C'] })
    expect(planStates(round()).get('d')).toEqual({ kind: 'waiting', on: ['Plan B', 'Plan C'] })
  })
  it('a needed plan that is gone counts as done', () => {
    const plans = [plan('c', { needs: ['gone'] })]
    expect(planStates(plans).get('c')).toEqual({ kind: 'open' })
  })
  it('two plans that need each other both wait and nothing loops', () => {
    const plans = [plan('a', { needs: ['b'] }), plan('b', { needs: ['a'] })]
    expect(kinds(plans)).toEqual(['waiting', 'waiting'])
    expect(openPlans(plans)).toEqual([])
    expect(nextPlan(plans)).toBeNull()
    expect(orderLine(plans)).toBeNull()
    expect(needsProblem('a', ['b'], plans)).toBe('cycle')
  })
  it('a plan that names itself does not block itself', () => {
    expect(planStates([plan('a', { needs: ['a'] })]).get('a')).toEqual({ kind: 'open' })
  })
  it('a row without needs (an old cached row) reads as needing nothing', () => {
    const old = { ...plan('a'), needs: undefined } as unknown as Plan
    expect(planStates([old]).get('a')).toEqual({ kind: 'open' })
    expect(usesOrder([{ ...old, prompt: null }])).toBe(false)
  })
})

describe('usesOrder and orderLine', () => {
  it('a card that does not use the order has no line', () => {
    const plans = [plan('a', { prompt: null }), plan('b', { prompt: null })]
    expect(usesOrder(plans)).toBe(false)
    expect(orderLine(plans)).toBeNull()
  })
  it('a prompt or a needs entry on any plan is using the order', () => {
    expect(usesOrder([plan('a', { prompt: null }), plan('b')])).toBe(true)
    expect(usesOrder([plan('a', { prompt: null }), plan('b', { prompt: null, needs: ['a'] })])).toBe(true)
  })
  it('many: two or more plans are open', () => {
    expect(orderLine(round())).toEqual({ kind: 'many', names: ['Plan A', 'Plan B'] })
    expect(orderLine(round({ a: 'done', b: 'done', c: 'done' }))).toEqual({ kind: 'many', names: ['Plan D', 'Plan E'] })
  })
  it('one: a single plan is open and nothing is building', () => {
    expect(orderLine(round({ a: 'done', b: 'done' }))).toEqual({ kind: 'one', names: ['Plan C'] })
  })
  it('beside: a single plan is open while another is building', () => {
    expect(orderLine(round({ a: 'building' }))).toEqual({ kind: 'beside', names: ['Plan B'] })
  })
  it('no line when nothing is open', () => {
    expect(orderLine(round({ a: 'building', b: 'building' }))).toBeNull()
    expect(orderLine(round({ a: 'done', b: 'done', c: 'done', d: 'done', e: 'done' }))).toBeNull()
  })
  it('an open plan without a prompt is left out of the line', () => {
    const plans = round().map((p) => (p.id === 'a' ? { ...p, prompt: null } : p))
    expect(orderLine(plans)).toEqual({ kind: 'one', names: ['Plan B'] })
    expect(orderLine([plan('a', { prompt: null }), plan('b', { prompt: null, needs: ['a'] })])).toBeNull()
  })
})

describe('a stopped plan', () => {
  const stopped = round({ a: 'done', b: 'done' }).map((p) => (p.id === 'c' ? { ...p, hold: 'Fable lota uppfærir planið fyrst' } : p))

  it('is held with its reason whatever it needs, and is never open, next or in the line', () => {
    expect(planStates(stopped).get('c')).toEqual({ kind: 'held', reason: 'Fable lota uppfærir planið fyrst' })
    expect(openPlans(stopped)).toEqual([])
    expect(nextPlan(stopped)).toBeNull()
    expect(orderLine(stopped)).toBeNull()
    const early = round().map((p) => (p.id === 'c' ? { ...p, hold: 'Stopp' } : p))
    expect(planStates(early).get('c')).toEqual({ kind: 'held', reason: 'Stopp' })
  })
  it('what needs a stopped plan waits for it by name', () => {
    expect(planStates(stopped).get('d')).toEqual({ kind: 'waiting', on: ['Plan C'] })
  })
  it('a blank hold is no hold, and a hold alone is using the order', () => {
    expect(holdOf(plan('a', { hold: ' \n ' }))).toBeNull()
    expect(holdOf(plan('a', { hold: ' Stopp ' }))).toBe('Stopp')
    expect(planStates([plan('a', { hold: '  ' })]).get('a')).toEqual({ kind: 'open' })
    expect(usesOrder([plan('a', { prompt: null, hold: 'Bíður ákvörðunar' })])).toBe(true)
  })
  it('a building or done plan is never held', () => {
    expect(planStates([plan('a', { status: 'building', hold: 'x' })]).get('a')).toEqual({ kind: 'building' })
    expect(planStates([plan('a', { status: 'done', hold: 'x' })]).get('a')).toEqual({ kind: 'done' })
  })
})

describe('nextPlan', () => {
  it('is the first open plan with a prompt', () => {
    expect(nextPlan(round())?.id).toBe('a')
    expect(nextPlan(round({ a: 'building' }))?.id).toBe('b')
    const noPromptOnA = round().map((p) => (p.id === 'a' ? { ...p, prompt: null } : p))
    expect(nextPlan(noPromptOnA)?.id).toBe('b')
  })
  it('falls back to the first building plan with a prompt, then to none', () => {
    expect(nextPlan(round({ a: 'building', b: 'building' }))?.id).toBe('a')
    expect(nextPlan(round({ a: 'done', b: 'done', c: 'done', d: 'done', e: 'done' }))).toBeNull()
    expect(nextPlan([plan('a', { prompt: null })])).toBeNull()
  })
})

describe('needsProblem', () => {
  const plans = round()
  it('accepts an order without a cycle, and a plan that is not saved yet', () => {
    expect(needsProblem('c', ['a', 'b'], plans)).toBeNull()
    expect(needsProblem(null, ['a', 'e'], plans)).toBeNull()
    expect(needsProblem('a', [], plans)).toBeNull()
  })
  it('refuses an id that is no plan of the card', () => {
    expect(needsProblem('c', ['a', 'x'], plans)).toBe('unknown')
    expect(needsProblem(null, ['x'], plans)).toBe('unknown')
  })
  it('refuses the plan itself', () => {
    expect(needsProblem('c', ['c'], plans)).toBe('self')
  })
  it('refuses a cycle through one or more plans', () => {
    expect(needsProblem('a', ['c'], plans)).toBe('cycle')
    expect(needsProblem('b', ['e'], plans)).toBe('cycle')
  })
  it('ends on a cycle that does not pass through the plan', () => {
    expect(needsProblem('c', ['a'], [plan('a', { needs: ['b'] }), plan('b', { needs: ['a'] }), plan('c')])).toBeNull()
  })
})

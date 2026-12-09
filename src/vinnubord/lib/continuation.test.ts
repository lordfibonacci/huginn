import { describe, it, expect } from 'vitest'
import { buildContinuationPrompt, resumeCommand, resumePrompt } from './continuation'
import type { Project, Item, Plan } from './types'

const project: Project = {
  id: 'pr', created_at: null, slug: 'p', name: 'Verkefni', repo_path: 'D:/repo', context_bundle: null, context_bundle_at: null, answer_moves_item: false,
}
const item = (over: Partial<Item> = {}): Item => ({
  id: '1a2b3c4d-0000-4000-8000-000000000000', created_at: null, project_id: 'pr', module_id: null, title: 'Titill',
  summary: 'Samantekt', body: 'Lýsing', status: 'waiting', waiting_on: null, tags: [], keywords: [], pos_x: 0, pos_y: 0, source_ref: null,
  next_step: 'Næsta skref', next_prompt: null, created_by: 'u', updated_by: null, updated_at: '2026-01-01T00:00:00Z',
  closed_at: null, snoozed_until: null, snooze_reason: null, waits_for: null, ...over,
})
const plan = (over: Partial<Plan> = {}): Plan => ({
  id: 'pl1', created_at: null, project_id: 'pr', item_id: 'i1', name: 'Plan A', path: 'docs/plan-a.md',
  status: 'todo', position: 0, updated_at: '2026-01-01T00:00:00Z', prompt: null, needs: [], hold: null, ...over,
})

describe('buildContinuationPrompt', () => {
  it('names the item by title and the 8 character id the CLI takes', () => {
    expect(buildContinuationPrompt(item()).split('\n')[0]).toBe('Huginn verk #1a2b3c4d: Titill')
  })
  it('points at item.md in the mirror folder by the 6 character id suffix and says to sync first', () => {
    const out = buildContinuationPrompt(item())
    expect(out).toContain('Keyrðu huginn sync og lestu item.md í möppunni í docs/huginn sem endar á 1a2b3c.')
    expect(out).toContain('huginn file get')
    expect(out).toContain('/huginn')
  })
  it('keeps the session from reading the whole folder', () => {
    const out = buildContinuationPrompt(item())
    expect(out).toContain('Skjölin í möppunni lestu eftir /huginn: öll þegar verkið er nýtt, annars aðeins þau sem verkið kallar á.')
    expect(out).toContain('saga.md geymir lokin plön og handtök, lestu hana aðeins þegar þú þarft þau.')
    expect(out).not.toContain('og skjölin í henni')
  })
  it('does not repeat what item.md carries', () => {
    const out = buildContinuationPrompt(item())
    expect(out).not.toContain('Samantekt')
    expect(out).not.toContain('Lýsing')
    expect(out).not.toContain('Næsta skref')
    expect(out).not.toContain('D:/repo')
  })
  it('lists the source and asks to read it when there is one', () => {
    const out = buildContinuationPrompt(item({ source_ref: 'docs/progress/109-kiosk.md' }))
    expect(out.split('\n')[1]).toBe('Heimild: docs/progress/109-kiosk.md')
    expect(out).toContain('og heimildina')
    expect(out).toContain('sem endar á 1a2b3c, og heimildina ef hún er skrá í repoinu.')
    expect(buildContinuationPrompt(item())).not.toContain('eimild')
  })
  it('ends with next_prompt verbatim after a blank line', () => {
    const out = buildContinuationPrompt(item({ next_prompt: 'LOKAORÐ næsta prompt' }))
    expect(out.endsWith('\n\nLOKAORÐ næsta prompt')).toBe(true)
  })
})

describe('resumeCommand', () => {
  it('suggests opus when the item is ready or building', () => {
    expect(resumeCommand(project, item({ status: 'ready' }), []).command).toBe('claude --model opus')
    expect(resumeCommand(project, item({ status: 'building' }), []).command).toBe('claude --model opus')
  })
  it('suggests opus when a plan is todo or building', () => {
    expect(resumeCommand(project, item(), [plan({ status: 'todo' })]).command).toBe('claude --model opus')
    expect(resumeCommand(project, item(), [plan({ status: 'building' })]).command).toBe('claude --model opus')
  })
  it('uses plain claude otherwise', () => {
    expect(resumeCommand(project, item(), [plan({ status: 'done' })]).command).toBe('claude')
    expect(resumeCommand(project, item({ status: 'new' }), []).command).toBe('claude')
  })
  it('gives the project folder, or null', () => {
    expect(resumeCommand(project, item(), []).folder).toBe('D:/repo')
    expect(resumeCommand({ ...project, repo_path: null }, item(), []).folder).toBeNull()
  })
})

describe('the prompt of a plan', () => {
  const open = plan({ id: 'pa', name: 'Plan A: fyrst', prompt: 'Lotuheiti: a' })
  const waiting = plan({ id: 'pb', name: 'Plan B: svo', prompt: 'Lotuheiti: b', needs: ['pa'], position: 1 })

  it('buildContinuationPrompt takes a prompt in place of the card\'s own', () => {
    const out = buildContinuationPrompt(item({ next_prompt: 'gamalt' }), 'Lotuheiti: a')
    expect(out.split('\n')[0]).toBe('Huginn verk #1a2b3c4d: Titill')
    expect(out.endsWith('\n\nLotuheiti: a')).toBe(true)
    expect(out).not.toContain('gamalt')
  })
  it('buildContinuationPrompt without a second argument is as before', () => {
    expect(buildContinuationPrompt(item({ next_prompt: 'gamalt' })).endsWith('\n\ngamalt')).toBe(true)
    expect(buildContinuationPrompt(item({ next_prompt: 'gamalt' }), null)).not.toContain('gamalt')
  })
  it('the next plan wins over a prompt left on the card', () => {
    expect(resumePrompt(item({ next_prompt: 'gamalt' }), [open, waiting])).toEqual({ prompt: 'Lotuheiti: a', plan: open })
  })
  it('a building plan is resumed when nothing is open', () => {
    const building = { ...open, status: 'building' as const }
    expect(resumePrompt(item(), [building, waiting])).toEqual({ prompt: 'Lotuheiti: a', plan: building })
  })
  it('without a plan prompt the card\'s own prompt is used', () => {
    const bare = plan({ id: 'pa' })
    expect(resumePrompt(item({ next_prompt: 'spjaldið' }), [bare])).toEqual({ prompt: 'spjaldið', plan: null })
    expect(resumePrompt(item(), [bare])).toEqual({ prompt: null, plan: null })
    expect(resumePrompt(item({ next_prompt: '  ' }), [])).toEqual({ prompt: null, plan: null })
  })
})

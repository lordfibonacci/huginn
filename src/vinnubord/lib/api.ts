import { supabase } from '../../shared/lib/supabase'
import { normalizeNote, storageSafeName, validateUpload } from './upload'
import { tagErrorMessage } from './tags'
import { CLOSED_HISTORY_DAYS, EVENTS_LIMIT } from './boardWindow'
import { fetchAll, ordered, type BoardList } from './paging'
import type { LocalRow } from './localWrites'
import { announce } from './writeBus'
import { checkPicture, PICTURE_MAX, PICTURE_TOO_MANY } from './pictures'
import {
  moduleDeleteBlock,
  participantErrorMessage,
  participantRemoveBlock,
  type PositionChange,
  type ProjectPatch,
} from './settings'
import type {
  Action,
  BoardData,
  Comment,
  Event,
  FileRow,
  Item,
  Module,
  Package,
  Participant,
  Plan,
  Project,
  Question,
  Read,
  Ruling,
  Tag,
  UnreadRow,
  View,
  ViewFilterJson,
  ViewPackPosition,
  ViewPosition,
  ViewZonePosition,
  Zone,
} from './types'

// Data layer for the vinnubord. Every function throws an Error with a short
// Icelandic message, followed by the Supabase message after a colon.

export const FILES_BUCKET = 'hg-files'
const SIGNED_URL_SECONDS = 3600

type DbError = { message: string } | null

function fail(message: string, error: DbError): never {
  throw new Error(error ? `${message}: ${error.message}` : message)
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession()
  const id = data.session?.user.id
  if (error || !id) fail('Þú ert ekki innskráð(ur).', error)
  return id
}

export async function loadBoard(projectId: string): Promise<BoardData> {
  const since = new Date(Date.now() - CLOSED_HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString()
  // count: 'exact' tells fetchAll when a list is whole.
  const byProject = (table: string) => supabase.from(table).select('*', { count: 'exact' }).eq('project_id', projectId)
  // Every list is read in pages (lib/paging.ts): one request returns at most 1000 rows.
  const all = (list: BoardList) => fetchAll((from, to) => ordered(byProject(list), list).range(from, to))

  const [
    project,
    participants,
    packages,
    modules,
    items,
    plans,
    files,
    questions,
    actions,
    rulings,
    comments,
    events,
    reads,
    unread,
    views,
    tags,
    viewPositions,
    viewPackPositions,
    zones,
    viewZonePositions,
  ] = await Promise.all([
    supabase.from('hg_projects').select('*').eq('id', projectId).maybeSingle(),
    all('hg_participants'),
    all('hg_packages'),
    all('hg_modules'),
    // Open items, plus items closed in the last 90 days for the module history.
    fetchAll((from, to) =>
      ordered(byProject('hg_items').or(`status.not.in.(done,dropped),closed_at.gte."${since}"`), 'hg_items').range(from, to),
    ),
    all('hg_plans'),
    all('hg_files'),
    all('hg_questions'),
    all('hg_actions'),
    all('hg_rulings'),
    all('hg_comments'),
    // The newest EVENTS_LIMIT events on purpose, never paged. Reversed below.
    supabase
      .from('hg_events')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(EVENTS_LIMIT),
    all('hg_reads'),
    fetchAll((from, to) =>
      ordered(supabase.rpc('hg_unread', { p_project: projectId }, { count: 'exact' }), 'hg_unread').range(from, to),
    ),
    all('hg_views'),
    all('hg_tags'),
    all('hg_view_positions'),
    all('hg_view_pack_positions'),
    all('hg_zones'),
    all('hg_view_zone_positions'),
  ])

  const results = [
    project,
    participants,
    packages,
    modules,
    items,
    plans,
    files,
    questions,
    actions,
    rulings,
    comments,
    events,
    reads,
    unread,
    views,
    tags,
    viewPositions,
    viewPackPositions,
    zones,
    viewZonePositions,
  ]
  const failed = results.find((r) => r.error)
  if (failed) fail('Gat ekki sótt borðið.', failed.error)
  if (!project.data) fail('Verkefnið fannst ekki.', null)

  return {
    project: project.data as Project,
    participants: (participants.data ?? []) as Participant[],
    packages: (packages.data ?? []) as Package[],
    modules: (modules.data ?? []) as Module[],
    items: (items.data ?? []) as Item[],
    plans: (plans.data ?? []) as Plan[],
    files: (files.data ?? []) as FileRow[],
    questions: (questions.data ?? []) as Question[],
    actions: (actions.data ?? []) as Action[],
    rulings: (rulings.data ?? []) as Ruling[],
    comments: (comments.data ?? []) as Comment[],
    events: ((events.data ?? []) as Event[]).reverse(),
    reads: (reads.data ?? []) as Read[],
    unread: (unread.data ?? []) as UnreadRow[],
    views: (views.data ?? []) as View[],
    tags: (tags.data ?? []) as Tag[],
    viewPositions: (viewPositions.data ?? []) as ViewPosition[],
    viewPackPositions: (viewPackPositions.data ?? []) as ViewPackPosition[],
    zones: (zones.data ?? []) as Zone[],
    viewZonePositions: (viewZonePositions.data ?? []) as ViewZonePosition[],
  }
}

export async function loadProjectBySlug(slug: string): Promise<Project | null> {
  const { data, error } = await supabase.from('hg_projects').select('*').eq('slug', slug).maybeSingle()
  if (error) fail('Gat ekki sótt verkefnið.', error)
  return (data ?? null) as Project | null
}

export type Membership = { participant: Participant; project: Project }

// The signed in user's participant rows, each with its project.
export async function listMyMemberships(): Promise<Membership[]> {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('hg_participants')
    .select('*, project:hg_projects(*)')
    .eq('user_id', userId)
  if (error) fail('Gat ekki sótt verkefnin þín.', error)

  const rows = (data ?? []) as Array<Participant & { project: Project | null }>
  return rows
    .filter((row) => row.project !== null)
    .map(({ project, ...participant }) => ({ participant, project: project as Project }))
    .sort((a, b) => a.project.name.localeCompare(b.project.name, 'is'))
}

export async function listMyProjects(): Promise<Project[]> {
  const memberships = await listMyMemberships()
  return memberships.map((m) => m.project)
}

export async function updateItemPosition(id: string, x: number, y: number): Promise<void> {
  const { error } = await supabase
    .from('hg_items')
    .update({ pos_x: Math.round(x), pos_y: Math.round(y) })
    .eq('id', id)
  if (error) fail('Gat ekki fært verkið.', error)
}

// A pack column dragged on the main board. Its modules have no position of
// their own, they follow the column.
export async function updatePackagePosition(id: string, x: number, y: number): Promise<void> {
  const { error } = await supabase
    .from('hg_packages')
    .update({ pos_x: Math.round(x), pos_y: Math.round(y) })
    .eq('id', id)
  if (error) fail('Gat ekki fært flokkinn.', error)
}

// A pack column dragged inside a view, same rule as upsertViewPosition.
export async function upsertViewPackPosition(
  projectId: string,
  viewId: string,
  packageId: string,
  x: number,
  y: number,
): Promise<void> {
  const { error } = await supabase
    .from('hg_view_pack_positions')
    .upsert(
      { project_id: projectId, view_id: viewId, package_id: packageId, pos_x: Math.round(x), pos_y: Math.round(y) },
      { onConflict: 'view_id,package_id' },
    )
  if (error) fail('Gat ekki fært flokkinn í sýninni.', error)
}

export async function createView(projectId: string, name: string, filter: ViewFilterJson): Promise<View> {
  const { count, error: countError } = await supabase
    .from('hg_views')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId)
  if (countError) fail('Gat ekki stofnað sýnina.', countError)
  const { data, error } = await supabase
    .from('hg_views')
    .insert({ project_id: projectId, name: name.trim(), filter, position: count ?? 0 })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki stofnað sýnina.', error)
  return data as View
}

export async function updateView(id: string, patch: { name?: string; filter?: ViewFilterJson }): Promise<void> {
  const update: { name?: string; filter?: ViewFilterJson } = {}
  if (patch.name !== undefined) update.name = patch.name.trim()
  if (patch.filter !== undefined) update.filter = patch.filter
  const { error } = await supabase.from('hg_views').update(update).eq('id', id)
  if (error) fail('Gat ekki vistað sýnina.', error)
}

export async function deleteView(id: string): Promise<void> {
  const { error } = await supabase.from('hg_views').delete().eq('id', id)
  if (error) fail('Gat ekki eytt sýninni.', error)
}

export async function upsertViewPosition(
  projectId: string,
  viewId: string,
  itemId: string,
  x: number,
  y: number,
): Promise<void> {
  const { error } = await supabase
    .from('hg_view_positions')
    .upsert(
      { project_id: projectId, view_id: viewId, item_id: itemId, pos_x: Math.round(x), pos_y: Math.round(y) },
      { onConflict: 'view_id,item_id' },
    )
  if (error) fail('Gat ekki fært verkið í sýninni.', error)
}

export type ZoneInput = {
  projectId: string
  title: string
  color: string
  note: string | null
  x: number
  y: number
  w: number
  h: number
}

export async function createZone(input: ZoneInput): Promise<Zone> {
  const { data, error } = await supabase
    .from('hg_zones')
    .insert({
      project_id: input.projectId,
      title: input.title,
      color: input.color,
      note: input.note,
      pos_x: Math.round(input.x),
      pos_y: Math.round(input.y),
      w: Math.round(input.w),
      h: Math.round(input.h),
    })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki stofnað kassann.', error)
  return data as Zone
}

export type ZonePatch = { title?: string; color?: string; note?: string | null }

export async function updateZone(id: string, patch: ZonePatch): Promise<void> {
  const update: ZonePatch = {}
  if (patch.title !== undefined) update.title = patch.title
  if (patch.color !== undefined) update.color = patch.color
  if (patch.note !== undefined) update.note = patch.note
  const { error } = await supabase.from('hg_zones').update(update).eq('id', id)
  if (error) fail('Gat ekki vistað kassann.', error)
}

export type ZoneRectPatch = { x?: number; y?: number; w?: number; h?: number }

// A box moved or resized on the main board. Only the given sides are written.
export async function updateZoneRect(id: string, patch: ZoneRectPatch): Promise<void> {
  const update: { pos_x?: number; pos_y?: number; w?: number; h?: number } = {}
  if (patch.x !== undefined) update.pos_x = Math.round(patch.x)
  if (patch.y !== undefined) update.pos_y = Math.round(patch.y)
  if (patch.w !== undefined) update.w = Math.round(patch.w)
  if (patch.h !== undefined) update.h = Math.round(patch.h)
  const { error } = await supabase.from('hg_zones').update(update).eq('id', id)
  if (error) fail('Gat ekki fært kassann.', error)
}

// A box moved inside a view, same rule as upsertViewPosition. Its size is
// never per view.
export async function upsertViewZonePosition(
  projectId: string,
  viewId: string,
  zoneId: string,
  x: number,
  y: number,
): Promise<void> {
  const { error } = await supabase
    .from('hg_view_zone_positions')
    .upsert(
      { project_id: projectId, view_id: viewId, zone_id: zoneId, pos_x: Math.round(x), pos_y: Math.round(y) },
      { onConflict: 'view_id,zone_id' },
    )
  if (error) fail('Gat ekki fært kassann í sýninni.', error)
}

export async function deleteZone(id: string): Promise<void> {
  const { error } = await supabase.from('hg_zones').delete().eq('id', id)
  if (error) fail('Gat ekki eytt kassanum.', error)
}

export async function createItem(input: {
  projectId: string
  title: string
  body?: string
  moduleId?: string | null
  tags?: string[]
  // Where the card lands on the board; the column default is used without it.
  pos?: { x: number; y: number }
}): Promise<Item> {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('hg_items')
    .insert({
      project_id: input.projectId,
      title: input.title,
      body: input.body ?? null,
      module_id: input.moduleId ?? null,
      tags: input.tags ?? [],
      created_by: userId,
      ...(input.pos ? { pos_x: Math.round(input.pos.x), pos_y: Math.round(input.pos.y) } : {}),
    })
    .select('*')
    .single()
  if (error || !data) fail('Gat ekki stofnað verkið.', error)
  return data as Item
}

export type ItemPatch = Partial<
  Pick<Item, 'title' | 'summary' | 'body' | 'module_id' | 'tags' | 'status' | 'waiting_on' | 'next_step' | 'next_prompt'>
>

// The card of a write whose trigger may have moved it (an answer hands it to the service
// user, 0003 and 0018; a new owner takes it along, 0021). Read, never computed here. A
// failed read is no error: the refetch brings the card.
async function cardRow(itemId: string): Promise<LocalRow[]> {
  const { data } = await supabase.from('hg_items').select('*').eq('id', itemId).maybeSingle()
  return data ? [{ list: 'items', row: data as Item }] : []
}

// The action row after a guarded write was refused, with its card when the action is
// closed (a close may have moved the card). The error arrives with the true row, so the
// screen never contradicts the database after a refused write. A failed read is no error:
// the refetch brings the rows.
async function actionRows(id: string): Promise<LocalRow[]> {
  const { data } = await supabase.from('hg_actions').select('*').eq('id', id).maybeSingle()
  if (!data) return []
  const row = data as Action
  return [{ list: 'actions', row }, ...(row.done_at !== null ? await cardRow(row.item_id) : [])]
}

const CLOSED_ALREADY = 'Handtakið er þegar afgreitt.'

// A guarded write that changed no row: the action is closed. Its true row is announced
// first, then the write fails.
async function refused(id: string): Promise<never> {
  announce(await actionRows(id))
  fail(CLOSED_ALREADY, null)
}

export async function updateItem(id: string, patch: ItemPatch): Promise<void> {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('hg_items')
    .update({ ...patch, updated_by: userId })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki vistað verkið.', error)
  const row = data?.[0] as Item | undefined
  if (row) announce([{ list: 'items', row }])
}

export type PictureInput = { file: Blob; name: string }

// The message was written but one or more of its pictures were not. The message stands
// without them; lost holds their positions in the pictures that were given.
export class PicturesLost extends Error {
  readonly lost: number[]
  constructor(lost: number[], names: string[]) {
    super(`Skilaboðin voru send en ekki tókst að vista ${names.join(', ')}.`)
    this.name = 'PicturesLost'
    this.lost = lost
  }
}

type MessageRow = {
  project_id: string
  item_id: string | null
  module_id: string | null
  action_id?: string
  asks?: boolean
  body: string
  user_id: string
}

// One chat message with its pictures (0022). The order is fixed by the design: the
// pictures go to storage, then the message is written, then one hg_files row per picture
// that points at it. Whatever fails after a picture reached storage takes that picture
// out of storage again. The message and the rows that went in are announced in one call,
// so the bubble shows with its pictures.
async function writeMessage(row: MessageRow, pictures: PictureInput[], failText: string): Promise<void> {
  if (pictures.length > 0 && !row.item_id) fail('Mynd getur aðeins fylgt skilaboðum á spjaldi.', null)
  if (pictures.length > PICTURE_MAX) throw new Error(PICTURE_TOO_MANY)
  for (const p of pictures) {
    const check = checkPicture({ name: p.name, type: p.file.type, size: p.file.size })
    if (!check.ok) throw new Error(check.reason)
  }

  const bucket = supabase.storage.from(FILES_BUCKET)
  const paths: string[] = []
  for (const p of pictures) {
    const path = `${row.project_id}/${row.item_id}/${crypto.randomUUID()}_${storageSafeName(p.name)}`
    const { error } = await bucket.upload(path, p.file, { contentType: p.file.type || undefined, upsert: false })
    if (error) {
      if (paths.length) await bucket.remove(paths)
      fail('Gat ekki hlaðið myndinni upp.', error)
    }
    paths.push(path)
  }

  const { data: comment, error } = await supabase.from('hg_comments').insert(row).select('*').single()
  if (error || !comment) {
    if (paths.length) await bucket.remove(paths)
    fail(failText, error)
  }

  const rows: LocalRow[] = [{ list: 'comments', row: comment as Comment }]
  const lost: number[] = []
  for (const [i, p] of pictures.entries()) {
    const { data: file, error: fileError } = await supabase
      .from('hg_files')
      .insert({
        project_id: row.project_id,
        item_id: row.item_id,
        comment_id: (comment as Comment).id,
        name: p.name,
        storage_path: paths[i],
        size: p.file.size,
        mime: p.file.type || null,
        uploaded_by: row.user_id,
      })
      .select('*')
      .single()
    if (fileError || !file) {
      console.error(fileError)
      await bucket.remove([paths[i]])
      lost.push(i)
    } else {
      rows.push({ list: 'files', row: file as FileRow })
    }
  }
  announce(rows)
  if (lost.length) throw new PicturesLost(lost, lost.map((i) => pictures[i].name))
}

export async function addComment(input: {
  projectId: string
  itemId?: string
  moduleId?: string
  body: string
  pictures?: PictureInput[]
}): Promise<void> {
  if (!input.itemId && !input.moduleId) fail('Athugasemd vantar verk eða módúl.', null)
  const userId = await currentUserId()
  await writeMessage(
    { project_id: input.projectId, item_id: input.itemId ?? null, module_id: input.moduleId ?? null, body: input.body, user_id: userId },
    input.pictures ?? [],
    'Gat ekki vistað athugasemdina.',
  )
}

// A message in the thread of an action. asks is true for a question to the
// service user ("Spyrja Claude"), false for a note. The database puts the row
// on the action's card (0019), item_id is sent for the realtime filter.
export async function addActionComment(input: {
  projectId: string
  itemId: string
  actionId: string
  body: string
  asks: boolean
  pictures?: PictureInput[]
}): Promise<void> {
  const userId = await currentUserId()
  await writeMessage(
    { project_id: input.projectId, item_id: input.itemId, module_id: null, action_id: input.actionId, asks: input.asks, body: input.body, user_id: userId },
    input.pictures ?? [],
    'Gat ekki vistað skilaboðin.',
  )
}

export async function answerQuestion(id: string, answer: string): Promise<void> {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('hg_questions')
    .update({ answer, answered_by: userId, answered_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki vistað svarið.', error)
  const row = data?.[0] as Question | undefined
  if (row) announce([{ list: 'questions', row }, ...(await cardRow(row.item_id))])
}

// The done state of an action, written without announcing it. Null when no row changed.
async function writeActionDone(id: string, done: boolean): Promise<Action | null> {
  const userId = await currentUserId()
  const patch = done
    ? { done_at: new Date().toISOString(), done_by: userId }
    : { done_at: null, done_by: null }
  const { data, error } = await supabase.from('hg_actions').update(patch).eq('id', id).select('*')
  if (error) fail('Gat ekki uppfært aðgerðina.', error)
  return (data?.[0] as Action | undefined) ?? null
}

// The answer of an open action, written without announcing it. No row back means the
// action was closed already.
async function writeAnswer(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<Action> {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('hg_actions')
    .update({
      done_at: new Date().toISOString(),
      done_by: userId,
      answer: answer.answer ?? null,
      answer_text: answer.text?.trim() || null,
    })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki vistað svarið.', error)
  const row = data?.[0] as Action | undefined
  if (!row) return refused(id)
  return row
}

export async function markActionDone(id: string, done: boolean): Promise<void> {
  const row = await writeActionDone(id, done)
  if (!row) return
  announce([{ list: 'actions', row }, ...(done ? await cardRow(row.item_id) : [])])
}

export async function answerAction(id: string, answer: { answer?: 'yes' | 'no'; text?: string }): Promise<void> {
  const row = await writeAnswer(id, answer)
  announce([{ list: 'actions', row }, ...(await cardRow(row.item_id))])
}

// A changed answer on a closed action. The database freezes the answer of a closed
// action (hg_actions_fields), so it is reopened and answered again, two writes. The
// reopen also clears the stored answer (the trigger nulls answer and answer_text), so
// onReopened tells the caller the old answer is gone. If the second write fails the
// action stays open and unanswered, and a plain answerAction finishes it. Neither write
// is announced on its own: the board never shows the action open in between, only the
// new answer, or the open action when the second write failed for a reason other than
// a refusal (a refused write announces the true row itself).
export async function changeAnswer(
  id: string,
  answer: { answer?: 'yes' | 'no'; text?: string },
  onReopened?: () => void,
): Promise<void> {
  const reopened = await writeActionDone(id, false)
  // Told only when the reopen changed a row: then the old answer is gone (0019b).
  if (reopened) onReopened?.()
  let row: Action
  try {
    row = await writeAnswer(id, answer)
  } catch (e) {
    // The second write did not reach a row. When it was refused, writeAnswer announced the
    // true row already (closed by someone else in between), and the reopened row would
    // contradict it. Any other failure leaves the action open, and the screen must say so:
    // the caller keeps the typed text. Should that write have landed and only its answer
    // been lost, the next send or load brings the closed row and the reader ends the edit.
    if (reopened && !(e instanceof Error && e.message === CLOSED_ALREADY)) {
      announce([{ list: 'actions', row: reopened }])
    }
    throw e
  }
  announce([{ list: 'actions', row }, ...(await cardRow(row.item_id))])
}

export async function snoozeAction(id: string, until: string, reason: string | null): Promise<void> {
  const { data, error } = await supabase
    .from('hg_actions')
    .update({ snoozed_until: until, snooze_reason: reason })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki frestað handtakinu.', error)
  const row = data?.[0] as Action | undefined
  if (!row) return refused(id)
  announce([{ list: 'actions', row }])
}

export async function wakeAction(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('hg_actions')
    .update({ snoozed_until: null, snooze_reason: null })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki tekið handtakið upp.', error)
  const row = data?.[0] as Action | undefined
  if (row) announce([{ list: 'actions', row }])
}

// Hands an open action to another participant. The action's own snooze is cleared, so
// the new owner sees it. The database moves the card with it when the old owner has
// nothing else open on it (0021).
export async function moveAction(id: string, owner: string): Promise<void> {
  const { data, error } = await supabase
    .from('hg_actions')
    .update({ owner, snoozed_until: null, snooze_reason: null })
    .eq('id', id)
    .is('done_at', null)
    .select('*')
  if (error) fail('Gat ekki fært handtakið.', error)
  const row = data?.[0] as Action | undefined
  if (!row) return refused(id)
  announce([{ list: 'actions', row }, ...(await cardRow(row.item_id))])
}

// A snooze is silent: no updated_by.
export async function snoozeItem(
  id: string,
  until: string,
  reason: string | null,
  waitsFor: string | null = null,
): Promise<void> {
  const { data, error } = await supabase
    .from('hg_items')
    .update({ snoozed_until: until, snooze_reason: reason, waits_for: waitsFor })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki frestað spjaldinu.', error)
  const row = data?.[0] as Item | undefined
  if (row) announce([{ list: 'items', row }])
}

export async function wakeItem(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('hg_items')
    .update({ snoozed_until: null, snooze_reason: null, waits_for: null })
    .eq('id', id)
    .select('*')
  if (error) fail('Gat ekki tekið spjaldið upp.', error)
  const row = data?.[0] as Item | undefined
  if (row) announce([{ list: 'items', row }])
}

// read_at is stamped by the database (hg_reads_stamp_trg, migration 0006), so
// a device clock behind the server cannot write a mark older than the change.
export async function markRead(itemId: string): Promise<void> {
  const userId = await currentUserId()
  const { data: item, error: itemError } = await supabase
    .from('hg_items')
    .select('project_id')
    .eq('id', itemId)
    .maybeSingle()
  if (itemError || !item) fail('Gat ekki merkt verkið lesið.', itemError)

  const { error } = await supabase.from('hg_reads').upsert(
    {
      project_id: (item as { project_id: string }).project_id,
      item_id: itemId,
      user_id: userId,
    },
    { onConflict: 'item_id,user_id' },
  )
  if (error) fail('Gat ekki merkt verkið lesið.', error)
}

// Every open item of the project read for the viewer, stamped by the server (0010).
export async function markAllRead(projectId: string): Promise<void> {
  const { error } = await supabase.rpc('hg_mark_all_read', { p_project: projectId })
  if (error) fail('Gat ekki merkt allt lesið.', error)
}

export async function uploadFile(input: { projectId: string; itemId: string; file: File; note?: string }): Promise<FileRow> {
  const check = validateUpload(input.file)
  if (!check.ok) throw new Error(check.reason)
  const note = normalizeNote(input.note)
  if (!note.ok) throw new Error(note.reason)

  const userId = await currentUserId()
  const path = `${input.projectId}/${input.itemId}/${crypto.randomUUID()}_${storageSafeName(input.file.name)}`

  const { error: uploadError } = await supabase.storage
    .from(FILES_BUCKET)
    .upload(path, input.file, { contentType: input.file.type || undefined, upsert: false })
  if (uploadError) fail('Gat ekki hlaðið skránni upp.', uploadError)

  const { data, error } = await supabase
    .from('hg_files')
    .insert({
      project_id: input.projectId,
      item_id: input.itemId,
      name: input.file.name,
      storage_path: path,
      size: input.file.size,
      mime: input.file.type || null,
      uploaded_by: userId,
      note: note.note,
    })
    .select('*')
    .single()
  if (error || !data) {
    // Do not leave an orphan object in the bucket when the row insert fails.
    await supabase.storage.from(FILES_BUCKET).remove([path])
    fail('Gat ekki skráð skrána.', error)
  }
  return data as FileRow
}

export async function fileUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(FILES_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_SECONDS)
  if (error || !data) fail('Gat ekki opnað skrána.', error)
  return data.signedUrl
}

// Signed urls for the thumbnails of chat pictures, one request for all of them. A path
// the server would not sign is left out of the map.
export async function fileUrls(storagePaths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  if (storagePaths.length === 0) return urls
  const { data, error } = await supabase.storage.from(FILES_BUCKET).createSignedUrls(storagePaths, SIGNED_URL_SECONDS)
  if (error || !data) fail('Gat ekki sótt myndirnar.', error)
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) urls.set(entry.path, entry.signedUrl)
  }
  return urls
}

// Text of a stored file, for the markdown reader in the panel.
export async function fileText(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(FILES_BUCKET).download(storagePath)
  if (error || !data) fail('Gat ekki lesið skrána.', error)
  return data.text()
}

// A save picker (Firefox, Safari with "always ask") can hold the download for a while.
const BLOB_REVOKE_MS = 60_000

// Blob route: a signed url with download garbles the name (filename* comes back double encoded, H%C3%B6...).
export async function downloadFile(file: Pick<FileRow, 'storage_path' | 'name'>): Promise<void> {
  const { data, error } = await supabase.storage.from(FILES_BUCKET).download(file.storage_path)
  if (error || !data) fail('Gat ekki sótt skrána.', error)
  const href = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = href
  a.download = file.name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Safari can lose the download when the url is revoked in the same task as the click.
  window.setTimeout(() => URL.revokeObjectURL(href), BLOB_REVOKE_MS)
}

// Marks a ruling as one to reverse ("snúa við"), or clears the mark.
export async function setRulingReversed(id: string, reversed: boolean): Promise<void> {
  const { error } = await supabase.from('hg_rulings').update({ reversed }).eq('id', id)
  if (error) fail('Gat ekki uppfært úrskurðinn.', error)
}

// ---------- Project settings ----------

export async function updateProject(id: string, patch: ProjectPatch): Promise<void> {
  if (Object.keys(patch).length === 0) return
  const { error } = await supabase.from('hg_projects').update(patch).eq('id', id)
  if (error) fail('Gat ekki vistað verkefnið.', error)
}

export type PackageInput = { id?: string; projectId: string; name: string; position: number; pos_x: number; pos_y: number }

// Inserts a package without id, updates it with one.
export async function upsertPackage(input: PackageInput): Promise<Package> {
  const fields = { name: input.name.trim(), position: input.position, pos_x: input.pos_x, pos_y: input.pos_y }
  const query = input.id
    ? supabase.from('hg_packages').update(fields).eq('id', input.id)
    : supabase.from('hg_packages').insert({ ...fields, project_id: input.projectId })
  const { data, error } = await query.select('*').single()
  if (error || !data) fail('Gat ekki vistað pakkann.', error)
  return data as Package
}

export type ModuleInput = {
  id?: string
  projectId: string
  packageId: string | null
  slug: string
  name: string
  statusLine: string | null
  color: string
  isGhost: boolean
  position: number
}

// Inserts a module without id, updates it with one.
export async function upsertModule(input: ModuleInput): Promise<Module> {
  const fields = {
    package_id: input.packageId,
    slug: input.slug,
    name: input.name.trim(),
    status_line: input.statusLine?.trim() ? input.statusLine.trim() : null,
    color: input.color,
    is_ghost: input.isGhost,
    position: input.position,
  }
  const query = input.id
    ? supabase.from('hg_modules').update(fields).eq('id', input.id)
    : supabase.from('hg_modules').insert({ ...fields, project_id: input.projectId })
  const { data, error } = await query.select('*').single()
  if (error || !data) fail('Gat ekki vistað módulinn.', error)
  return data as Module
}

// Writes new positions after a move up or down in a list (see reorder).
export async function setPositions(table: 'hg_packages' | 'hg_modules', changes: PositionChange[]): Promise<void> {
  const results = await Promise.all(
    changes.map((c) => supabase.from(table).update({ position: c.position }).eq('id', c.id)),
  )
  const failed = results.find((r) => r.error)
  if (failed) fail('Gat ekki vistað röðina.', failed.error)
}

// Only a module without items and without comments can go (ruling R24):
// comments would be removed with it by the cascade. Closed items count too,
// so both counts are asked of the database, not taken from the loaded board.
export async function deleteModule(id: string): Promise<void> {
  const head = { count: 'exact' as const, head: true }
  const [items, comments] = await Promise.all([
    supabase.from('hg_items').select('id', head).eq('module_id', id),
    supabase.from('hg_comments').select('id', head).eq('module_id', id),
  ])
  if (items.error || items.count === null) fail('Gat ekki athugað verk módulsins.', items.error)
  if (comments.error || comments.count === null) fail('Gat ekki athugað athugasemdir módulsins.', comments.error)
  const block = moduleDeleteBlock(items.count, comments.count)
  if (block) throw new Error(block)
  const { error } = await supabase.from('hg_modules').delete().eq('id', id)
  if (error) fail('Gat ekki eytt módulnum.', error)
}

export async function addParticipantByEmail(
  projectId: string,
  email: string,
  short: string,
  displayName: string,
): Promise<Participant> {
  const { data, error } = await supabase.rpc('hg_add_participant', {
    p_project: projectId,
    p_email: email.trim(),
    p_short: short.trim(),
    p_name: displayName.trim(),
  })
  const known = error ? participantErrorMessage(error.code, error.message) : null
  if (known) throw new Error(known)
  if (error || !data) fail('Gat ekki bætt þátttakandanum við.', error)
  return data as Participant
}

// Never yourself and never the service user (ruling R24).
export async function removeParticipant(participant: Participant, viewerId: string): Promise<void> {
  const block = participantRemoveBlock(participant, viewerId)
  if (block) throw new Error(block)
  const { error } = await supabase.from('hg_participants').delete().eq('id', participant.id)
  if (error) fail('Gat ekki fjarlægt þátttakandann.', error)
}

// The tag list (spec 4.4). A taken name and the RPCs' own refusals come back
// in Icelandic through tagErrorMessage, anything else as fallback plus message.
function tagFail(fallback: string, error: { code?: string; message: string } | null): never {
  throw new Error(tagErrorMessage(error?.code, error?.message ?? '') ?? (error ? `${fallback}: ${error.message}` : fallback))
}

export async function addTag(projectId: string, name: string): Promise<Tag> {
  const { data, error } = await supabase
    .from('hg_tags')
    .insert({ project_id: projectId, name, created_by: await currentUserId() })
    .select('*')
    .single()
  if (error || !data) tagFail('Gat ekki bætt tagginu við.', error)
  return data as Tag
}

export async function renameTag(id: string, name: string): Promise<void> {
  const { error } = await supabase.rpc('hg_tag_rename', { p_tag: id, p_name: name })
  if (error) tagFail('Gat ekki endurnefnt taggið.', error)
}

export async function mergeTag(fromId: string, intoId: string): Promise<void> {
  const { error } = await supabase.rpc('hg_tag_merge', { p_from: fromId, p_into: intoId })
  if (error) tagFail('Gat ekki sameinað töggin.', error)
}

export async function deleteTag(id: string): Promise<void> {
  const { error } = await supabase.rpc('hg_tag_delete', { p_tag: id })
  if (error) tagFail('Gat ekki eytt tagginu.', error)
}

// Every event of one card, oldest first. loadBoard holds only the newest EVENTS_LIMIT
// events of the whole project, so the panel of a card reads that card's own history
// here when it opens (hooks/useItemEvents.ts). Read in pages like the lists of
// loadBoard. The order is written here and not in BOARD_ORDER, which has a CLI copy
// and lists only what loadBoard pages through; it ends in the key, so it is total.
export async function loadItemEvents(itemId: string): Promise<Event[]> {
  const events = await fetchAll((from, to) =>
    supabase.from('hg_events').select('*', { count: 'exact' }).eq('item_id', itemId).order('created_at').order('id').range(from, to),
  )
  if (events.error) fail('Gat ekki sótt sögu spjaldsins.', events.error)
  return events.data as Event[]
}

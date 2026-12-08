import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStamp } from '../../shared/lib/dateUtils'
import { useItemEvents } from '../hooks/useItemEvents'
import { groupActions } from '../lib/actions'
import { addComment, markRead } from '../lib/api'
import { cardChat, latestForeignCommentAt } from '../lib/chat'
import { documentFiles } from '../lib/files'
import type { BoardToday } from '../lib/mine'
import { fileCountsByItem } from '../lib/panel'
import { actionRowFresh, isFresh, latestForeignAt, readAtOf } from '../lib/reads'
import type { ReaderMode } from '../lib/reader'
import { itemStatusLabel, itemTone } from '../lib/status'
import { threadsByAction } from '../lib/thread'
import type { Action, BoardData, FileRow, Item } from '../lib/types'
import { ActionReader } from './panel/ActionReader'
import { ChatTab } from './panel/ChatTab'
import { CommentBox } from './panel/CommentBox'
import { FilesTab } from './panel/FilesTab'
import { HistoryTab } from './panel/HistoryTab'
import { QuestionsTab } from './panel/QuestionsTab'
import { StatusTab } from './panel/StatusTab'

// Its own chunk, with marked: the board bundle never carries the reader.
const FileReader = lazy(() => import('./panel/FileReader'))

type Props = {
  data: BoardData
  item: Item
  viewerId: string
  day: BoardToday
  // The md or txt file open in the reader, looked up live by the parent, or null.
  readerFile: FileRow | null
  // Opens the reader on a file id, or closes it with null.
  onReader: (fileId: string | null) => void
  // The action open in the action reader, looked up live by the parent, or null.
  readerAction: Action | null
  // Opens the action reader on an action id, or closes it with null.
  onActionReader: (id: string | null) => void
}

type Tab = 'status' | 'chat' | 'files' | 'questions' | 'history'
const TABS: Tab[] = ['status', 'chat', 'files', 'questions', 'history']

// The panel of one item. Everything shown is derived from data on each
// render; the tab, drafts and scroll position are local state, so the parent
// keys this component by item id and a realtime refetch keeps them. All tab
// bodies stay mounted, so switching tabs keeps them too.
export function ItemPanel({ data, item, viewerId, day, readerFile, onReader, readerAction, onActionReader }: Props) {
  // The viewer's read mark as it was when the panel opened. First hook, so it
  // reads before the mark effect writes; the parent keys the panel by item id,
  // so it runs once per opened item and the fresh marks survive the panel's
  // own markRead and realtime refetches.
  const [readAtOnOpen] = useState(() => readAtOf(data.reads, item.id, viewerId))
  const fresh = useCallback(
    (at: string | null, by: string | null) => isFresh(at, by, readAtOnOpen, viewerId),
    [readAtOnOpen, viewerId],
  )
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('status')
  // Stamp of the last send, so the chat goes to the bottom from any tab.
  const [sentAt, setSentAt] = useState(0)
  // Lesa or Md in the file reader, kept while the panel is open.
  const [readerMode, setReaderMode] = useState<ReaderMode>('read')
  const bodyRef = useRef<HTMLDivElement | null>(null)
  // Every event of this card: read once when the panel opens, then kept current by the
  // board's own list (hooks/useItemEvents.ts). Staða reads the earlier waits out of
  // it and Saga shows it whole.
  const itemEvents = useItemEvents(item.id, data.events)

  // Read on open, and again whenever someone else adds an event to the item
  // while it is open. Own changes do not move foreignAt, so they cost no write.
  const itemId = item.id
  const foreignAt = latestForeignAt(data.events, itemId, viewerId)
  useEffect(() => {
    markRead(itemId).catch((e: unknown) => console.error(e))
  }, [itemId, foreignAt, viewerId])

  // The chat tab dot: lit while a message on the item is fresh and the chat
  // has not been opened since the panel opened. A message by someone else
  // that arrives while another tab is open lights it again; one that arrives
  // while the chat is open does not.
  const [chatSeen, setChatSeen] = useState(false)
  const comments = cardChat(data.comments, itemId)
  const foreignCommentAt = latestForeignCommentAt(data.comments, itemId, viewerId)
  useEffect(() => {
    if (tab !== 'chat' && fresh(foreignCommentAt, null)) setChatSeen(false)
    // Only a new foreign message moves it, not a tab change.
  }, [foreignCommentAt])
  const chatDot = !chatSeen && comments.some((c) => fresh(c.created_at, c.user_id))

  const choose = (next: Tab) => {
    setTab(next)
    if (next === 'chat') {
      // ChatTab sets the scroll itself once it is visible.
      setChatSeen(true)
      return
    }
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }

  // Til baka from the reader lands on the Skjöl tab.
  const openReader = (file: FileRow) => {
    setTab('files')
    onReader(file.id)
  }

  const tone = itemTone(item, viewerId, data.participants, day)
  const label = itemStatusLabel(item, viewerId, data.participants, day)
  const module = data.modules.find((m) => m.id === item.module_id) ?? null
  const files = documentFiles(data.files.filter((f) => f.item_id === item.id))
  const plans = data.plans.filter((p) => p.item_id === item.id)
  const fileCount = fileCountsByItem(data.files, data.plans).get(item.id) ?? 0
  const questions = data.questions.filter((q) => q.item_id === item.id)
  const openQuestions = questions.filter((q) => q.answer === null).length
  // The rows ActionList marks new: only the active group (open, not snoozed), by the
  // action itself or a fresh message in its thread.
  const threads = threadsByAction(data.comments)
  const freshActions = groupActions(
    data.actions.filter((a) => a.item_id === item.id),
    day.today,
  ).active.filter((a) => actionRowFresh(a, threads.get(a.id) ?? [], fresh)).length
  const moverId = item.updated_by ?? item.created_by
  const mover = data.participants.find((p) => p.user_id === moverId)
  const moduleName = module ? module.name : t('vinnubord.panel.noModule')

  const tabLabel = (k: Tab) => {
    if (k === 'files' && fileCount > 0) return t('vinnubord.panel.tabs.filesCount', { count: fileCount })
    if (k === 'questions' && openQuestions > 0) return t('vinnubord.panel.tabs.questionsCount', { count: openQuestions })
    return t(`vinnubord.panel.tabs.${k}`)
  }

  // While a file or an action is open its reader takes the panel's place; the panel
  // stays mounted under it (hidden), so tabs, drafts and scroll survive Til baka.
  return (
    <>
      <div className={`hg-pn hg-tone-${tone}`} hidden={readerFile !== null || readerAction !== null}>
        <header className="hg-pn-head">
          <div className="hg-pn-st">
            <i aria-hidden="true" />
            {label}
          </div>
          <h2 className="hg-pn-title">{item.title}</h2>
          <p className="hg-pn-sub">
            {mover
              ? t('vinnubord.panel.sub', { module: moduleName, name: mover.display_name, when: formatStamp(item.updated_at) })
              : t('vinnubord.panel.subNoMover', { module: moduleName })}
          </p>
          {item.tags.length > 0 && (
            <div className="hg-pn-tags">
              {item.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}
        </header>
        <div className="hg-pn-tabs" role="tablist">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`hg-tab-${k}`}
              aria-selected={tab === k}
              aria-controls={`hg-tabpanel-${k}`}
              className={`hg-pn-tab${tab === k ? ' hg-pn-tab-on' : ''}`}
              aria-label={k === 'chat' && chatDot ? t('vinnubord.chat.unreadTab') : undefined}
              onClick={() => choose(k)}
            >
              {tabLabel(k)}
              {k === 'chat' && chatDot && <i className="hg-pn-tab-dot" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {/* Every tab stays mounted and inactive ones are hidden, so drafts and
            a touched status control survive switching tabs. */}
        <div ref={bodyRef} className="hg-pn-body">
          <div role="tabpanel" id="hg-tabpanel-status" aria-labelledby="hg-tab-status" hidden={tab !== 'status'}>
            <StatusTab
              data={data}
              item={item}
              module={module}
              tone={tone}
              label={label}
              fresh={fresh}
              freshActions={freshActions}
              day={day}
              events={itemEvents.events}
              onReadAction={(id) => {
                setTab('status')
                onActionReader(id)
              }}
            />
          </div>
          <div role="tabpanel" id="hg-tabpanel-chat" aria-labelledby="hg-tab-chat" hidden={tab !== 'chat'}>
            <ChatTab
              itemId={item.id}
              comments={data.comments}
              participants={data.participants}
              viewerId={viewerId}
              fresh={fresh}
              active={tab === 'chat'}
              sentAt={sentAt}
              bodyRef={bodyRef}
              files={data.files}
            />
          </div>
          <div role="tabpanel" id="hg-tabpanel-files" aria-labelledby="hg-tab-files" hidden={tab !== 'files'}>
            <FilesTab files={files} plans={plans} participants={data.participants} fresh={fresh} onRead={openReader} />
          </div>
          <div role="tabpanel" id="hg-tabpanel-questions" aria-labelledby="hg-tab-questions" hidden={tab !== 'questions'}>
            <QuestionsTab questions={questions} participants={data.participants} fresh={fresh} />
          </div>
          <div role="tabpanel" id="hg-tabpanel-history" aria-labelledby="hg-tab-history" hidden={tab !== 'history'}>
            <HistoryTab
              itemId={item.id}
              events={itemEvents.events}
              state={itemEvents.state}
              onRetry={itemEvents.retry}
              comments={data.comments}
              actions={data.actions}
              participants={data.participants}
              fresh={fresh}
            />
          </div>
        </div>
        <CommentBox
          pictures
          onSend={(body, pictures) => addComment({ projectId: item.project_id, itemId: item.id, body, pictures })}
          onSent={() => {
            choose('chat')
            setSentAt(Date.now())
          }}
        />
      </div>
      {readerFile && (
        <Suspense fallback={<p className="hg-pn-muted">{t('vinnubord.loading')}</p>}>
          <FileReader
            key={readerFile.storage_path}
            file={readerFile}
            mode={readerMode}
            onMode={setReaderMode}
            onBack={() => onReader(null)}
          />
        </Suspense>
      )}
      {readerAction && (
        <ActionReader
          key={readerAction.id}
          action={readerAction}
          item={item}
          participants={data.participants}
          comments={data.comments}
          files={data.files}
          viewerId={viewerId}
          today={day.today}
          sequence={groupActions(data.actions.filter((a) => a.item_id === item.id), day.today).active.map((a) => a.id)}
          onGo={onActionReader}
          onBack={() => onActionReader(null)}
          onOpenItem={null}
        />
      )}
    </>
  )
}

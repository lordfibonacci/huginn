import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../shared/hooks/useAuth'
import { useIsMobile } from '../../shared/hooks/useIsMobile'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import { LanguageToggle } from '../../shared/components/LanguageToggle'
import type { FilterApi } from '../hooks/useFilter'
import { markAllRead } from '../lib/api'
import type { FilterOption } from '../lib/filters'
import { RECENT_HOURS, parseRecentHours, type RecentHours } from '../lib/recent'
import { BUCKET_TONE, type Counts, type Tone } from '../lib/status'
import type { Participant, Project } from '../lib/types'
import { FilterIcon, ListIcon, MineIcon, PlusIcon, SearchIcon } from './barIcons'
import { FilterMenu, useDismiss } from './FilterMenu'

const LEGEND: [Tone, string][] = [['gold', 'gold'], ['coral', 'coral'], ['lilac', 'lilac'], ['teal', 'teal'], ['stone', 'stone']]

type Props = {
  project: Project
  projects: Project[]
  counts: Counts
  // The "nýlega breytt" pill: cards moved inside the viewer's window, and the window itself.
  recent: { count: number; hours: RecentHours; onHours: (h: RecentHours) => void }
  filter: FilterApi
  tags: FilterOption[]
  packages: FilterOption[]
  participants: Participant[]
  viewer: { userId: string; participant: Participant | null; email: string | null }
  live: boolean
  viewMenu: ReactNode
  filterSheetOpen: boolean
  onOpenFilters: () => void
  // Chosen packages and tags, plus one when a view is active.
  picks: number
  onNewItem: () => void
  listOpen: boolean
  onToggleList: () => void
  // Draw mode: the next press and drag on the board draws a new box.
  drawing: boolean
  onToggleDraw: () => void
  // Every increment (Ctrl+F or Cmd+F on the board) opens, focuses and selects the search field.
  searchRequest: number
  // The list "Hjá þér núna": the number of lines that wait on the viewer, and whether it is open.
  mineCount: number
  mineOpen: boolean
  onToggleMine: () => void
}

// Pill order: recently changed first (drawn on its own, it is no status), then
// unread, new, waiting on you, waiting on others, in build, on hold.
const COUNT_ORDER: (keyof Counts)[] = ['unread', 'new', 'mine', 'others', 'build', 'parked']

// The top bar above the board. From 1024 px two rows: brand, project name,
// search, package and tag menus, the view menu, then the Hjá þér núna button,
// the Kassi button, the list button, the live dot, participants, the viewer
// menu and "+ Nýtt verk"; the counters (which are the status filter) fill the
// second row, with "Hreinsa" last while a filter is on. Below 1024 px search
// sits behind a magnifier button and the package, tag and view menus behind a
// filter button that opens the filter sheet. The project is chosen in the
// viewer menu. Below 768 px the bar is one row, the counters and the viewer
// menu, and BottomBar carries the buttons; the search field then opens as a
// second row. The bar sits outside the board element, so its clicks never
// reach the board's pan or deselect.
export function TopBar({
  project,
  projects,
  counts,
  recent,
  filter,
  tags,
  packages,
  participants,
  viewer,
  live,
  viewMenu,
  filterSheetOpen,
  onOpenFilters,
  picks,
  onNewItem,
  listOpen,
  onToggleList,
  drawing,
  onToggleDraw,
  searchRequest,
  mineCount,
  mineOpen,
  onToggleMine,
}: Props) {
  const { t, i18n } = useTranslation()
  const narrow = useMediaQuery('(max-width: 1023px)')
  // Below 768 px the bar is the counters and the viewer menu; BottomBar has the buttons.
  const phone = useIsMobile()
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const f = filter.filter
  const searching = searchOpen || f.q !== ''

  // Every open asks for focus once. The layout effect runs right after the
  // commit that shows the field (on a narrow bar it is hidden until then), so
  // the focus never hits a hidden input, from the magnifier or from Ctrl+F.
  const [focusAsk, setFocusAsk] = useState(0)
  const openSearch = useCallback(() => {
    setSearchOpen(true)
    setFocusAsk((n) => n + 1)
  }, [])
  useLayoutEffect(() => {
    if (focusAsk === 0) return
    searchRef.current?.focus()
    searchRef.current?.select()
  }, [focusAsk])

  // Only a request made while this bar is mounted opens the search: the bar
  // mounts again after a project switch, and an old count must not steal focus.
  // A layout effect, like the focus itself: a tap on the search button of the
  // bottom bar must reach focus() inside the same tap, or an iPhone keeps its
  // keyboard shut.
  const handledRequest = useRef(searchRequest)
  useLayoutEffect(() => {
    if (searchRequest === handledRequest.current) return
    handledRequest.current = searchRequest
    openSearch()
  }, [searchRequest, openSearch])

  // A pill shows when it counts something or is switched on, so an active
  // tone whose count drops to 0 can still be switched off.
  const pills = COUNT_ORDER.filter((k) => counts[k] > 0 || (k === 'unread' ? f.unread : f.tones.has(BUCKET_TONE[k])))
  const others = participants.filter((p) => p.user_id !== viewer.userId)

  return (
    <header className={`hg-top${searching ? ' hg-top-searching' : ''}`}>
      {!phone && (
        <div className="hg-top-a">
          <span className="hg-brand">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 14c3-6 8-9 15-9-1 2-1 4 0 5-3 0-5 1-6 3 2 0 3 1 4 3-4 0-7-1-9-3-1 1-2 2-4 1z" />
              <circle cx="15.5" cy="8.5" r=".9" />
            </svg>
            <span className="hg-brand-name">Huginn</span>
          </span>
          <span className="hg-proj" title={project.name}>{project.name}</span>
        </div>
      )}

      <div className="hg-counts" role="group" aria-label={t('vinnubord.top.counters')}>
        {(recent.count > 0 || f.recent) && (
          <button
            type="button"
            className={`hg-count hg-count-recent${f.recent ? ' hg-on' : ''}`}
            aria-pressed={f.recent}
            title={t(`vinnubord.top.recent.hint.${recent.hours}`)}
            onClick={filter.toggleRecent}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="6" />
              <path d="M8 4.5V8l2.5 1.5" />
            </svg>
            <b>{recent.count}</b>
            <span>{t('vinnubord.board.counts.recent').toLocaleLowerCase(i18n.language)}</span>
          </button>
        )}
        {pills.map((k) => {
          const tone = BUCKET_TONE[k]
          const isUnread = k === 'unread'
          const on = isUnread ? f.unread : f.tones.has(tone)
          const label = t(`vinnubord.board.counts.${k}`).toLocaleLowerCase(i18n.language)
          return (
            <button
              key={k}
              type="button"
              className={`hg-count hg-tone-${tone}${isUnread ? ' hg-count-unread' : ''}${on ? ' hg-on' : ''}`}
              aria-pressed={on}
              onClick={() => (isUnread ? filter.toggleUnread() : filter.toggleTone(tone))}
            >
              <i aria-hidden="true" />
              <b>{counts[k]}</b>
              <span>{label}</span>
            </button>
          )
        })}
        {!narrow && filter.active && (
          <button type="button" className="hg-clear" onClick={filter.clear}>
            {t('vinnubord.top.clear')}
          </button>
        )}
      </div>

      <div className="hg-top-s">
        <SearchIcon className="hg-search-icon" />
        <input
          ref={searchRef}
          className="hg-search"
          type="search"
          value={f.q}
          placeholder={t('vinnubord.top.search')}
          aria-label={t('vinnubord.top.search')}
          onChange={(e) => filter.setQuery(e.target.value)}
          onBlur={() => setSearchOpen(false)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            // Esc in the field clears it and leaves it, nothing else closes:
            // stopping the event here also stops the native keydown before it
            // reaches the window listeners (side panel, list, board selection).
            e.stopPropagation()
            if (f.q !== '') filter.setQuery('')
            e.currentTarget.blur()
          }}
        />
      </div>

      {!narrow && (
        <div className="hg-top-g">
          <FilterMenu
            label={t('vinnubord.top.package')}
            options={packages}
            selected={f.packages}
            onToggle={filter.togglePackage}
            empty={t('vinnubord.top.noPackages')}
          />
          <FilterMenu
            label={t('vinnubord.top.tags')}
            options={tags}
            selected={f.tags}
            onToggle={filter.toggleTag}
            empty={t('vinnubord.top.noTags')}
          />
          {viewMenu}
        </div>
      )}

      <div className="hg-top-b">
        {!phone && (
          <>
            <button
              type="button"
              className={`hg-icon-btn hg-mine-btn${mineOpen ? ' hg-on' : ''}`}
              aria-label={t('vinnubord.mine.button', { count: mineCount })}
              aria-pressed={mineOpen}
              onClick={onToggleMine}
            >
              <MineIcon />
              <span className="hg-mine-badge">{mineCount > 0 ? mineCount : ''}</span>
            </button>
            <button
              type="button"
              className={`hg-icon-btn hg-zone-btn${drawing ? ' hg-on' : ''}`}
              aria-label={t('vinnubord.top.newZone')}
              aria-pressed={drawing}
              onClick={onToggleDraw}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <rect x="2" y="3" width="12" height="10" rx="2.5" />
                <path d="M8 6v4M6 8h4" />
              </svg>
            </button>
            <button
              type="button"
              className={`hg-icon-btn hg-list-btn${listOpen ? ' hg-on' : ''}`}
              aria-label={t('vinnubord.top.list')}
              aria-pressed={listOpen}
              onClick={onToggleList}
            >
              <ListIcon />
            </button>
          </>
        )}
        <span
          className={`hg-live${live ? '' : ' hg-live-off'}`}
          role="status"
          title={live ? t('vinnubord.top.liveHint') : t('vinnubord.top.connectingHint')}
        >
          <i aria-hidden="true" />
          <span>{live ? t('vinnubord.top.live') : t('vinnubord.top.connecting')}</span>
        </span>
        {!phone && (
          <button
            type="button"
            className={`hg-icon-btn hg-search-btn${f.q !== '' ? ' hg-on' : ''}`}
            aria-label={t('vinnubord.top.openSearch')}
            aria-expanded={searching}
            onClick={openSearch}
          >
            <SearchIcon />
          </button>
        )}
        {narrow && !phone && (
          <button
            type="button"
            className={`hg-icon-btn hg-filter-btn${picks > 0 ? ' hg-on' : ''}`}
            aria-label={t('vinnubord.top.filters')}
            aria-expanded={filterSheetOpen}
            onClick={onOpenFilters}
          >
            <FilterIcon />
            {picks > 0 && <em>{picks}</em>}
          </button>
        )}
        {others.length > 0 && (
          <ul className="hg-who" aria-label={t('vinnubord.top.participants')}>
            {others.map((p) => (
              <li key={p.id} className={`hg-top-av${p.is_service ? ' hg-top-av-service' : ''}`} title={p.display_name}>
                <span aria-hidden="true">{p.short}</span>
                <span className="hg-sr">{p.display_name}</span>
              </li>
            ))}
          </ul>
        )}
        <ViewerMenu project={project} projects={projects} viewer={viewer} recent={recent} />
        {!phone && (
          <button type="button" className="hg-new" onClick={onNewItem} aria-label={t('vinnubord.top.newItem')}>
            <PlusIcon />
            <span>{t('vinnubord.top.newItem')}</span>
          </button>
        )}
      </div>
    </header>
  )
}

// The viewer's own avatar (ruling R4): the project choice, project settings, language and sign out.
function ViewerMenu({
  project,
  projects,
  viewer,
  recent,
}: {
  project: Project
  projects: Project[]
  viewer: Props['viewer']
  recent: Props['recent']
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [marking, setMarking] = useState(false)
  const root = useRef<HTMLDivElement | null>(null)
  const menuId = useId()
  const close = useCallback(() => setOpen(false), [])
  useDismiss(root, open, close)
  const p = viewer.participant
  const name = p?.display_name ?? viewer.email ?? ''

  async function handleSignOut() {
    setBusy(true)
    // The menu is a back layer (lib/back.ts): closed first, its history entry
    // is taken back and no board entry is left behind the login page.
    close()
    try {
      // The protected route sends a signed out user to /login.
      await signOut()
    } catch (e) {
      console.error(e)
      setBusy(false)
    }
  }

  async function handleMarkAll() {
    setMarking(true)
    try {
      await markAllRead(project.id)
      close()
    } catch (e) {
      // The menu stays open so the viewer can try again.
      console.error(e)
    } finally {
      setMarking(false)
    }
  }

  return (
    <div ref={root} className="hg-dd hg-dd-end">
      <button
        type="button"
        className={`hg-top-av hg-viewer${p?.is_service ? ' hg-top-av-service' : ''}`}
        aria-label={t('vinnubord.top.viewerMenu', { name })}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">{p?.short ?? '?'}</span>
      </button>
      {open && (
        <div id={menuId} className="hg-menu hg-viewer-menu" role="group" aria-label={t('vinnubord.top.viewerMenu', { name })}>
          <p className="hg-menu-who">
            <b>{name}</b>
            {viewer.email && viewer.email !== name && <span>{viewer.email}</span>}
          </p>
          {projects.length > 1 && (
            <label className="hg-menu-row hg-proj-row">
              <span>{t('vinnubord.top.project')}</span>
              <select
                value={project.slug}
                onChange={(e) => {
                  close()
                  navigate(`/p/${e.target.value}`)
                }}
              >
                {projects.map((pr) => (
                  <option key={pr.id} value={pr.slug}>
                    {pr.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Link className="hg-chip" to={`/p/${project.slug}/stillingar`} onClick={close}>
            {t('vinnubord.top.settings')}
          </Link>
          <button type="button" className="hg-chip" disabled={marking} onClick={() => void handleMarkAll()}>
            {t('vinnubord.top.markAllRead')}
          </button>
          <label className="hg-menu-row hg-recent-row">
            <span>{t('vinnubord.top.recent.window')}</span>
            <select value={recent.hours} onChange={(e) => recent.onHours(parseRecentHours(e.target.value))}>
              {RECENT_HOURS.map((h) => (
                <option key={h} value={h}>
                  {t(`vinnubord.top.recent.hours.${h}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="hg-menu-sep" />
          <ul className="hg-legend" aria-label={t('vinnubord.top.legend.title')}>
            {LEGEND.map(([tone, key]) => (
              <li key={tone} className={`hg-tone-${tone}`}><i className="hg-legend-dot" aria-hidden="true" />{t(`vinnubord.top.legend.${key}`)}</li>
            ))}
          </ul>
          <div className="hg-menu-sep" />
          <div className="hg-menu-row">
            <span>{t('vinnubord.top.language')}</span>
            <LanguageToggle className="hg-lang" />
          </div>
          <button type="button" className="hg-chip" onClick={() => void handleSignOut()} disabled={busy}>
            {t('vinnubord.top.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}

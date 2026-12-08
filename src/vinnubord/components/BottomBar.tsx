import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { BackIcon, FilterIcon, ListIcon, MineIcon, PlusIcon, SearchIcon } from './barIcons'

type Props = {
  listOpen: boolean
  onToggleList: () => void
  // The list "Hjá þér núna": the number of lines that wait on the viewer, and whether it is open.
  mineCount: number
  mineOpen: boolean
  onToggleMine: () => void
  onNewItem: () => void
  // Opens the search field of the top bar; on while a search word is set.
  searchOn: boolean
  onSearch: () => void
  // Chosen packages and tags, plus one when a view is active.
  picks: number
  filterSheetOpen: boolean
  onOpenFilters: () => void
  // Something is open (a layer, lib/back.ts): the middle button is back, not the plus.
  canBack: boolean
  onBack: () => void
}

// The plus takes no press this long after a back press, so the second tap of
// a double tap that closed the last layer does not open the new item sheet.
const NEW_GUARD_MS = 400

// The bottom bar of a phone (below 768 px): the buttons the one row top bar
// has no room for, at the thumb. List, Hjá þér, new item, search, filters.
// It is a flex child under the board, so the board and everything laid over
// it (zoom control, toast, list) end above it, and so does the panel page
// (a card, Hjá þér); the filter and new item sheets rise over it. While
// anything is open the middle button is back in place of the plus.
export function BottomBar({
  listOpen,
  onToggleList,
  mineCount,
  mineOpen,
  onToggleMine,
  onNewItem,
  searchOn,
  onSearch,
  picks,
  filterSheetOpen,
  onOpenFilters,
  canBack,
  onBack,
}: Props) {
  const { t } = useTranslation()
  const lastBack = useRef(0)
  return (
    <nav className="hg-bot" aria-label={t('vinnubord.bottom.label')}>
      <button type="button" className={`hg-bot-btn hg-bot-list${listOpen ? ' hg-on' : ''}`} aria-pressed={listOpen} onClick={onToggleList}>
        <span className="hg-bot-icon">
          <ListIcon />
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.list')}</span>
      </button>
      <button
        type="button"
        className={`hg-bot-btn hg-bot-mine${mineOpen ? ' hg-on' : ''}`}
        aria-label={t('vinnubord.mine.button', { count: mineCount })}
        aria-pressed={mineOpen}
        onClick={onToggleMine}
      >
        <span className="hg-bot-icon">
          <MineIcon />
          {mineCount > 0 && <em className="hg-bot-badge hg-bot-badge-mine">{mineCount}</em>}
        </span>
        <span className="hg-bot-text">{t('vinnubord.bottom.mine')}</span>
      </button>
      <span className="hg-bot-slot">
        {canBack ? (
          <button
            type="button"
            className="hg-bot-back"
            aria-label={t('vinnubord.panel.act.back')}
            onClick={() => {
              lastBack.current = performance.now()
              onBack()
            }}
          >
            <BackIcon />
          </button>
        ) : (
          <button
            type="button"
            className="hg-bot-new"
            aria-label={t('vinnubord.top.newItem')}
            onClick={() => {
              if (performance.now() - lastBack.current >= NEW_GUARD_MS) onNewItem()
            }}
          >
            <PlusIcon />
          </button>
        )}
      </span>
      <button type="button" className={`hg-bot-btn hg-bot-search${searchOn ? ' hg-on' : ''}`} onClick={onSearch}>
        <span className="hg-bot-icon">
          <SearchIcon />
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.search')}</span>
      </button>
      <button
        type="button"
        className={`hg-bot-btn hg-bot-filter${picks > 0 ? ' hg-on' : ''}`}
        aria-label={t('vinnubord.top.filters')}
        aria-expanded={filterSheetOpen}
        onClick={onOpenFilters}
      >
        <span className="hg-bot-icon">
          <FilterIcon />
          {picks > 0 && <em className="hg-bot-badge">{picks}</em>}
        </span>
        <span className="hg-bot-text">{t('vinnubord.top.filters')}</span>
      </button>
    </nav>
  )
}

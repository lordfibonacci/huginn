import { useTranslation } from 'react-i18next'
import { buildContinuationPrompt } from '../../lib/continuation'
import { hasPrompt, joinNames, orderLine, planStates, usesOrder, type OrderLine, type PlanState } from '../../lib/planOrder'
import { PLAN_STATUS_NAMES } from '../../lib/status'
import type { Item, Plan, Ruling } from '../../lib/types'
import { CopyButton, useCopy } from '../CopyButton'
import { RulingList } from './RulingList'

type Props = {
  item: Item
  plans: Plan[]
  rulings: Ruling[]
}

const NOW_KEY: Record<OrderLine['kind'], string> = {
  one: 'vinnubord.panel.planNowOne',
  many: 'vinnubord.panel.planNowMany',
  beside: 'vinnubord.panel.planNowBeside',
}

// The item's plans in order, the status of each, its repo path to copy and
// its rulings folded away underneath. On a card that uses the order
// (lib/planOrder.ts) one line above the list says which plans may be built
// now, and each plan says whether it may be built or what it waits for and
// offers its own prompt to copy.
export function PlanList({ item, plans, rulings }: Props) {
  const { t } = useTranslation()
  const sorted = [...plans].sort((a, b) => a.position - b.position)
  const states = usesOrder(sorted) ? planStates(sorted) : null
  const line = orderLine(sorted)
  const and = t('vinnubord.panel.planAnd')
  return (
    <>
      {line && <p className="hg-plan-now">{t(NOW_KEY[line.kind], { names: joinNames(line.names, and) })}</p>}
      <ul className="hg-pn-list">
        {sorted.map((plan) => {
          const own = rulings.filter((r) => r.plan_id === plan.id)
          const state = states?.get(plan.id) ?? null
          return (
            <li key={plan.id} className={`hg-plan hg-plan-${plan.status}`}>
              <div className="hg-plan-row">
                <span className="hg-plan-name">{plan.name}</span>
                <span className="hg-pill">{PLAN_STATUS_NAMES[plan.status]}</span>
              </div>
              {plan.path && (
                <div className="hg-path">
                  <code>{plan.path}</code>
                  <CopyButton text={plan.path} what={t('vinnubord.panel.copyOf.planPath')} />
                </div>
              )}
              {state && <PlanOrder item={item} plan={plan} state={state} and={and} />}
              {own.length > 0 && (
                <details className="hg-details">
                  <summary>{t('vinnubord.panel.rulings', { count: own.length })}</summary>
                  <RulingList rulings={own} />
                </details>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

// One line under the path: "Má byggja núna", "Prompt vantar", "Bíður: Plan B"
// or "Stöðvað: <ástæða>", and the button that copies the plan's prompt. A
// waiting or stopped plan has no button, so a plan that must wait is not
// started by one click. A done plan has no line.
function PlanOrder({ item, plan, state, and }: { item: Item; plan: Plan; state: PlanState; and: string }) {
  const { t } = useTranslation()
  const { state: copied, copy } = useCopy()
  const canCopy = (state.kind === 'open' || state.kind === 'building') && hasPrompt(plan)
  if (state.kind === 'done' || (state.kind === 'building' && !canCopy)) return null
  return (
    <div className="hg-plan-order">
      {state.kind === 'open' && canCopy && <span className="hg-plan-open">{t('vinnubord.panel.planOpen')}</span>}
      {state.kind === 'open' && !canCopy && <span className="hg-pn-muted">{t('vinnubord.panel.planNoPrompt')}</span>}
      {state.kind === 'waiting' && (
        <span className="hg-pn-muted">{t('vinnubord.panel.planWaits', { names: joinNames(state.on, and) })}</span>
      )}
      {state.kind === 'held' && <span className="hg-plan-held">{t('vinnubord.panel.planHeld', { reason: state.reason })}</span>}
      {canCopy && (
        <button type="button" className="hg-btn hg-plan-copy" onClick={() => void copy(buildContinuationPrompt(item, plan.prompt))}>
          {copied === 'ok' ? t('vinnubord.panel.copied') : copied === 'fail' ? t('vinnubord.panel.copyFailed') : t('vinnubord.panel.planCopyPrompt')}
        </button>
      )}
      <span className="hg-sr" role="status">
        {copied === 'ok' ? t('vinnubord.panel.copied') : ''}
      </span>
    </div>
  )
}

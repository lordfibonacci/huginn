import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatStampShort } from '../../../shared/lib/dateUtils'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { actionParts } from '../../lib/actions'
import { answerQuestion } from '../../lib/api'
import type { Item, Participant, Question } from '../../lib/types'
import { Text } from './ActionReader'

type Props = {
  question: Question
  item: Item
  participants: Participant[]
  hasNext: boolean
  onNext: () => void
  onBack: () => void
  onOpenItem: () => void
}

// One question to the viewer, read and answered in the frame of the action reader.
// The question is looked up live by the parent, so the answer shows as soon as the write
// announces its row; the load confirms it.
export function QuestionReader({ question, item, participants, hasNext, onNext, onBack, onOpenItem }: Props) {
  const { t } = useTranslation()
  const { busy, error, run } = useAsyncAction()
  const [text, setText] = useState('')
  // A sent answer keeps the form locked until the announced row shows the question answered.
  const [sent, setSent] = useState(false)
  const act = (key: string, opts?: Record<string, unknown>) => t(`vinnubord.panel.act.${key}`, opts)
  const parts = actionParts({ title: null, body: question.body, advice: null })
  const asker = participants.find((p) => p.user_id === question.asked_by) ?? null
  const locked = busy || sent
  const answer = text.trim()

  const send = () => {
    if (answer === '' || locked) return
    void run(() => answerQuestion(question.id, answer)).then((ok) => {
      if (ok) setSent(true)
    })
  }

  return (
    <div className="hg-reader">
      <div className="hg-reader-bar">
        <button type="button" className="hg-btn hg-btn-ghost" onClick={onBack}>
          {act('toList')}
        </button>
      </div>
      <div className="hg-ar-body hg-pn-body">
        <h3 className="hg-ar-title">{parts.title}</h3>
        <div className="hg-ar-meta">
          <span className="hg-kind hg-kind-text">{act('kind.text')}</span>
          <button type="button" onClick={onOpenItem}>
            {item.title}
          </button>
          <span>{t('vinnubord.mine.question', { name: asker?.display_name ?? '?' })}</span>
          {question.created_at && <span>{formatStampShort(question.created_at)}</span>}
        </div>
        {parts.body.trim() !== parts.title.trim() && (
          <div className="hg-ar-text">
            <Text text={parts.body} />
          </div>
        )}
        {/* A paragraph that starts with "Ráðlegging:" is split off as advice; it
            shows under its own label, as in ActionReader. */}
        {parts.advice && (
          <>
            <div className="hg-ar-label">{act('advice')}</div>
            <div className="hg-ar-text hg-ar-advice">
              <Text text={parts.advice} />
            </div>
          </>
        )}
      </div>
      <div className="hg-ar-answer">
        {error && (
          <p className="hg-pn-error" role="alert">
            {error}
          </p>
        )}
        {question.answer === null ? (
          <>
            <div className="hg-ar-label">{act('answerHead')}</div>
            <textarea
              value={text}
              maxLength={4000}
              placeholder={act('textPlaceholder')}
              aria-label={act('textPlaceholder')}
              disabled={locked}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="hg-ar-btns">
              <button type="button" className="hg-btn hg-btn-primary hg-btn-big" disabled={locked || answer === ''} onClick={send}>
                {act('send')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="hg-ar-label">{act('theAnswer')}</div>
            <div className="hg-ar-btns">
              <div className="hg-ar-closed">
                <span className="hg-ar-result hg-ans-text">{question.answer}</span>
              </div>
              <span className="hg-ar-spacer" />
              {hasNext ? (
                <button type="button" className="hg-btn hg-btn-primary" onClick={onNext}>
                  {act('next')}
                </button>
              ) : (
                <button type="button" className="hg-btn hg-btn-primary" onClick={onBack}>
                  {act('toList')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

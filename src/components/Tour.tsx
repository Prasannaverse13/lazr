import { useEffect } from 'react'

export const TOUR_STEPS = [
  { at: 'crew', title: 'Meet the crew', text: 'Each agent has one job and one color. Their cursors show who is doing what right now.' },
  { at: 'legacy', title: 'Digger reads', text: 'Digger walks the COBOL line by line. This panel follows Digger as it reads.' },
  { at: 'modern', title: 'Scribes write', text: 'Scribes port paragraphs at the same time. Keeper checks each line. Every line links back to its COBOL line.' },
  { at: 'feed', title: 'Follow the handoffs', text: 'Activity lists each handoff as it happens, newest on top.' },
  { at: 'notes', title: 'Seer explains', text: 'Seer writes a plain note for every paragraph so new teammates know what it did.' },
  { at: 'bar', title: 'You are in control', text: 'Play, scrub, change speed or turn on sound. Space plays and pauses. R starts over.' },
]

export function Tour({ index, onNext, onClose }: { index: number; onNext: () => void; onClose: () => void }) {
  const s = TOUR_STEPS[index]
  useEffect(() => {
    const el = document.querySelector(`[data-tour="${s.at}"]`)
    el?.classList.add('tour-focus')
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return () => el?.classList.remove('tour-focus')
  }, [s.at])
  return (
    <div className="tour">
      <small>
        {index + 1} of {TOUR_STEPS.length}
      </small>
      <b>{s.title}</b>
      <p>{s.text}</p>
      <div className="tour-row">
        <button className="link" onClick={onClose}>
          Skip
        </button>
        <button className="btn dark small" onClick={onNext}>
          {index + 1 < TOUR_STEPS.length ? 'Next' : 'Done'}
        </button>
      </div>
    </div>
  )
}

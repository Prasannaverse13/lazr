import type { Agent } from '../engine/plan'

interface Props {
  agents: Agent[]
  written: number
  totalLines: number
  progress: number
  playing: boolean
  speed: number
  sound: boolean
  onPlay: () => void
  onSpeed: () => void
  onSound: () => void
  onTour: () => void
  onSeek: (f: number) => void
}

export function ControlBar(p: Props) {
  return (
    <div className="bar" data-tour="bar">
      <div className="bar-faces">
        {p.agents.map((a, i) => (
          <span key={a.id} className="face" title={`${a.name}: ${a.role}`} style={{ background: a.color, zIndex: 20 - i }}>
            {a.name[0]}
          </span>
        ))}
      </div>
      <span className="bar-txt">
        <b>{p.agents.length}</b> agents
      </span>
      <span className="bar-txt">
        <b>{p.written}</b> / {p.totalLines} lines
      </span>
      <input
        className="bar-seek"
        type="range"
        min={0}
        max={1000}
        value={Math.round(p.progress * 1000)}
        onChange={(e) => p.onSeek(Number(e.target.value) / 1000)}
        aria-label="Timeline"
        style={{ ['--p' as string]: `${p.progress * 100}%` }}
      />
      <button className="bar-btn" onClick={p.onPlay} aria-label={p.playing ? 'Pause' : 'Play'}>
        {p.playing ? '❚❚' : '▶'}
      </button>
      <button className="bar-btn" onClick={p.onTour}>
        Tour
      </button>
      <button className="bar-btn" onClick={p.onSpeed}>
        {p.speed}x
      </button>
      <button className="bar-btn" onClick={p.onSound} aria-label="Sound">
        {p.sound ? '🔊' : '🔈'}
      </button>
    </div>
  )
}

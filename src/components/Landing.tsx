import { HeroTitle } from './HeroTitle'
import { Workspace } from './Workspace'

const CREW = [
  { name: 'Digger', color: '#F97316', job: 'Reads every COBOL line and maps paragraphs, fields and PIC sizes.' },
  { name: 'Scribes', color: '#8B5CF6', job: 'Port paragraphs to typed TypeScript in parallel. Every line keeps a link to its source.' },
  { name: 'Keeper', color: '#EC4899', job: 'Reviews each new line the moment it lands.' },
  { name: 'Seer', color: '#0EA5E9', job: 'Writes plain notes so the next person understands the old logic.' },
  { name: 'Warden', color: '#10B981', job: 'Runs property based tests. Hundreds of random inputs. Same output or no ship.' },
]

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#F4E7B5" />
      <path d="M10 8 V22 H22" stroke="#15122B" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="10" r="3" fill="#F97316" />
    </svg>
  )
}

export function Nav() {
  return (
    <nav className="nav">
      <a href="#/" className="brand">
        <Logo /> lazr
      </a>
      <div className="nav-links">
        <a href="#how">How it works</a>
        <a href="#crew">The crew</a>
        <a href="#proof">Proof</a>
        <a href="#kiro">Built with Kiro</a>
      </div>
      <div className="nav-right">
        <a className="nav-plain" href="https://github.com/" target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a className="btn dark" href="#/app">
          Open Lazr
        </a>
      </div>
    </nav>
  )
}

export function Landing() {
  return (
    <div className="landing">
      <Nav />
      <header className="hero">
        <p className="eyebrow">
          <span className="pulse" /> 5 agents. 1 graveyard of old code.
        </p>
        <HeroTitle />
        <p className="sub">Lazr is a crew of AI agents that rebuilds COBOL as clean TypeScript while you watch. Then it proves nothing changed.</p>
        <div className="hero-cta">
          <a className="btn dark big" href="#/app">
            Raise your first program
          </a>
          <a className="btn ghost big" href="#how">
            See how it works
          </a>
        </div>
        <p className="tiny">Free. Runs in your browser. No sign up.</p>
      </header>

      <div className="stage">
        <div className="window">
          <div className="window-bar">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span className="window-title">lazr · PAYROLL.cbl → payroll.ts</span>
          </div>
          <Workspace embedded />
        </div>
      </div>

      <section className="trio">
        <div>
          <span className="emoji">👀</span>
          <h3>Watch every agent</h3>
          <p>Each agent has a live cursor. You see who reads, who writes and who checks, line by line.</p>
        </div>
        <div>
          <span className="emoji">🧪</span>
          <h3>Proof, not vibes</h3>
          <p>Warden runs the old and new code side by side on hundreds of random inputs before anything ships.</p>
        </div>
        <div>
          <span className="emoji">🔗</span>
          <h3>Every line traced</h3>
          <p>Each TypeScript line points back to the COBOL line it came from. Audits stay easy.</p>
        </div>
      </section>

      <section className="split" id="how">
        <div>
          <p className="eyebrow">How it works</p>
          <h2>Paste. Raise. Ship.</h2>
          <ol className="steps">
            <li>
              <b>Paste a program.</b> Drop in a .cbl file or pick one of ours.
            </li>
            <li>
              <b>Raise it.</b> Digger maps the code. Scribes port each paragraph at the same time.
            </li>
            <li>
              <b>Check the proof.</b> Warden compares both programs on random inputs and shows the smallest failing case if any.
            </li>
            <li>
              <b>Ship it.</b> Download typed TypeScript plus a ready property test for your CI.
            </li>
          </ol>
        </div>
        <div className="keys">
          <div className="keyrow">
            <kbd className="cap">Space</kbd>
            <span>Raise or pause</span>
          </div>
          <div className="keyrow">
            <kbd className="cap">R</kbd>
            <span>Raise again</span>
          </div>
          <div className="keyrow">
            <kbd className="cap">1</kbd>
            <kbd className="cap">2</kbd>
            <kbd className="cap">4</kbd>
            <span>Speed</span>
          </div>
          <div className="keyrow">
            <kbd className="cap">Ctrl</kbd>
            <kbd className="cap">Enter</kbd>
            <span>Raise while editing</span>
          </div>
        </div>
      </section>

      <section className="crew-sec" id="crew">
        <p className="eyebrow">The crew</p>
        <h2>Five agents. One job each.</h2>
        <div className="crew-grid">
          {CREW.map((c) => (
            <div className="crew-card" key={c.name}>
              <span className="crew-pin" style={{ background: c.color }} />
              <h3>{c.name}</h3>
              <p>{c.job}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="split proof-sec" id="proof">
        <div>
          <p className="eyebrow">Proof</p>
          <h2>Same input. Same output. Every time.</h2>
          <p className="body">
            Rewrites fail quietly. A rounding rule changes. A field loses a digit. Lazr keeps COBOL rules like PIC truncation in a shared runtime, then Warden checks the new code against the old on random and edge inputs. When something drifts you get the smallest input that breaks it.
          </p>
        </div>
        <pre className="snippet">
          <span className="hl-kw">test</span>(<span className="hl-str">'payroll matches PAYROLL.cbl'</span>, () =&gt; {'{'}
          {'\n'}  fc.assert(fc.property(input, (i) =&gt;
          {'\n'}    expect(payroll(i)).toEqual(runLegacy(i))
          {'\n'}  ), {'{'} numRuns: 300 {'}'})
          {'\n'}
          {'}'})
          {'\n\n'}
          <span className="hl-com">✓ 300 random inputs · 0 mismatches</span>
        </pre>
      </section>

      <section className="kiro" id="kiro">
        <p className="eyebrow">Built with Kiro</p>
        <h2>Specs first. Hooks always on.</h2>
        <div className="kiro-grid">
          <div>
            <b>Specs</b>
            <p>Parser, agent choreography and equivalence proof each started as a Kiro spec with requirements, design and tasks.</p>
          </div>
          <div>
            <b>Steering</b>
            <p>Product, tech and COBOL rules live in steering files so every session writes code the same way.</p>
          </div>
          <div>
            <b>Hooks</b>
            <p>Saving engine code reruns the property tests. Adding a sample asks the agent to add a matching test.</p>
          </div>
          <div>
            <b>Custom agents</b>
            <p>Digger, Scribe, Keeper, Seer and Warden exist as Kiro agents too, each with its own prompt and tools.</p>
          </div>
        </div>
      </section>

      <section className="cta">
        <h2>Ready to raise the dead?</h2>
        <p>Your first program takes about a minute.</p>
        <a className="btn dark big" href="#/app">
          Open Lazr
        </a>
      </section>

      <footer className="foot">
        <div className="foot-brand">
          <a href="#/" className="brand">
            <Logo size={22} /> lazr
          </a>
          <p>Old code. New life.</p>
        </div>
        <div>
          <b>Product</b>
          <a href="#/app">Open Lazr</a>
          <a href="#how">How it works</a>
          <a href="#proof">Proof</a>
        </div>
        <div>
          <b>Project</b>
          <a href="#kiro">Built with Kiro</a>
          <a href="https://kiroween.devpost.com/" target="_blank" rel="noreferrer">
            Kiroween 2026
          </a>
        </div>
        <div>
          <b>Help</b>
          <a href="#/app">Supported COBOL</a>
          <a href="https://github.com/" target="_blank" rel="noreferrer">
            Source
          </a>
        </div>
        <p className="copy">© 2026 Lazr. MIT licensed.</p>
      </footer>
    </div>
  )
}

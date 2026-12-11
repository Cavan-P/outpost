import { useMemo, useState } from 'react'
import type { OpeningDef } from '../data/openings'
import { coverage, type Gap } from '../lib/coverage'
import { useProgressVersion } from '../lib/progress'

type Open = (id: string, mode: 'learn' | 'practice', flip: boolean) => void

const open = (d: OpeningDef, onOpen: Open) => onOpen(d.id.replace(/~flip$/, ''), 'learn', !!d.flipped)

/** Moves played less often than this are tucked behind "show rarer moves". */
const RARE = 2

/** "1.Nc3" for White's first move, "1…c6" for Black's reply. */
const moveText = (g: Gap) => (g.moves.length === 1 ? `1.${g.moves[0]}` : `1…${g.moves[1]}`)

function Suggestion({ d, onOpen }: { d: OpeningDef; onOpen: Open }) {
  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-md bg-zinc-800/80 px-2 py-1 text-xs text-zinc-100 ring-1 ring-white/5 hover:bg-zinc-700 hover:ring-brand-500/40"
      onClick={() => open(d, onOpen)}
      title={d.flipped ? `${d.name} is your opponent's opening — this teaches you how to meet it` : `Learn ${d.name}`}
    >
      {d.flipped && <span className="text-sky-300">vs.</span>}
      {d.name}
      <span className="text-brand-400">→</span>
    </button>
  )
}

/** One uncovered move: what they play, how often, and openings that would answer it. */
function GapRow({ g, onOpen }: { g: Gap; onOpen: Open }) {
  return (
    <li className="space-y-1.5 rounded-lg bg-white/[0.02] p-2.5 ring-1 ring-white/5">
      <div className="flex items-center gap-2">
        <span className="font-mono text-sm font-semibold text-zinc-50">{moveText(g)}</span>
        <span className="h-1 w-16 overflow-hidden rounded bg-zinc-800" aria-hidden>
          <span className="block h-full bg-amber-400/70" style={{ width: `${Math.min(100, g.share * 2.5)}%` }} />
        </span>
        <span className="text-[11px] text-zinc-500">played in ~{g.share}% of games</span>
      </div>
      {g.suggest.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-500">Learn one of:</span>
          {g.suggest.map((d) => (
            <Suggestion key={d.id} d={d} onOpen={onOpen} />
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500">No opening in Outpost covers this yet — you can add your own lines in My Repertoire.</p>
      )}
    </li>
  )
}

/** ✓ / ✗ pills for every common move, so you can see the whole picture at a glance. */
function Chips({ gaps }: { gaps: Gap[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {gaps.map((g) => (
        <span
          key={g.moves.join()}
          title={g.covered.length ? `Answered by ${g.covered.map((d) => d.name).join(', ')}` : 'None of your openings answer this yet'}
          className={`rounded px-2 py-0.5 font-mono text-xs ring-1 ${g.covered.length ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30' : 'text-zinc-500 ring-white/10'}`}
        >
          {g.covered.length ? '✓' : '·'} {moveText(g)}
        </span>
      ))}
    </div>
  )
}

/** Uncovered moves, common ones first; rare ones fold away. */
function GapList({ gaps, onOpen, limit }: { gaps: Gap[]; onOpen: Open; limit: number }) {
  const [more, setMore] = useState(false)
  const sorted = [...gaps].sort((a, b) => b.share - a.share)
  const common = sorted.filter((g) => g.share >= RARE).slice(0, limit)
  const rare = sorted.filter((g) => !common.includes(g))
  if (!sorted.length) return <p className="text-sm text-emerald-300/90">✓ You have an answer to all of these.</p>
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {(more ? [...common, ...rare] : common).map((g) => (
          <GapRow key={g.moves.join()} g={g} onOpen={onOpen} />
        ))}
      </ul>
      {rare.length > 0 && (
        <button className="text-xs text-zinc-500 hover:text-zinc-200" onClick={() => setMore((m) => !m)}>
          {more ? 'Hide rarer moves' : `+ ${rare.length} rarer move${rare.length === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  )
}

const pct = (gaps: Gap[]) => Math.round(gaps.filter((g) => g.covered.length).reduce((s, g) => s + g.share, 0))

/**
 * "What to learn next": common moves your openings don't answer yet, and which Outpost openings would.
 * Only openings in your repertoire count (shelved ones don't).
 */
export function CoveragePanel({ onOpen }: { onOpen: Open }) {
  const version = useProgressVersion()
  const cov = useMemo(() => coverage(), [version]) // eslint-disable-line react-hooks/exhaustive-deps
  const [expanded, setExpanded] = useState(false)
  const blackGaps = cov.black.filter((g) => !g.covered.length)
  const blackPct = pct(cov.black)
  const whiteGaps = cov.white.flatMap((w) => w.replies.filter((r) => !r.covered.length))
  const commonGaps = [...blackGaps, ...whiteGaps].filter((g) => g.share >= RARE).length

  const summary = [
    blackPct ? `As Black you're ready for ~${blackPct}% of games` : 'No Black repertoire yet',
    cov.white.length ? (whiteGaps.length ? `as White, ${whiteGaps.length} common Black repl${whiteGaps.length === 1 ? 'y has' : 'ies have'} no answer` : 'as White, every common reply is covered') : 'no White repertoire yet',
  ].join(' · ')

  return (
    <section className="rounded-xl ring-1 ring-white/10">
      <button className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-4 text-left" onClick={() => setExpanded((o) => !o)} aria-expanded={expanded}>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-widest text-zinc-400">What to learn next</span>
          <span className="block text-sm text-zinc-300">{summary}</span>
        </span>
        <span className="rounded-md px-2 py-1 text-xs text-brand-400 ring-1 ring-brand-500/30">
          {expanded ? 'Hide ▴' : commonGaps ? `${commonGaps} suggestion${commonGaps === 1 ? '' : 's'} ▾` : 'Details ▾'}
        </span>
      </button>
      {expanded && (
        <div className="space-y-4 border-t border-white/5 p-4">
          <p className="text-xs text-zinc-500">
            Moves your opponents play often that none of your openings answer yet, most common first. Green means you're covered. Pick an opening to start learning it — "vs." ones teach you how to meet your opponent's opening.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-zinc-200">When you play Black</h3>
              <p className="text-xs text-zinc-500">White's first move — do you have a reply?</p>
              <Chips gaps={cov.black} />
              <GapList gaps={blackGaps} onOpen={onOpen} limit={5} />
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-zinc-200">When you play White</h3>
              {!cov.white.length ? (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-500">You don't have a White opening in your repertoire yet. Good places to start:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {cov.whiteSuggest.map((d) => (
                      <Suggestion key={d.id} d={d} onOpen={onOpen} />
                    ))}
                  </div>
                </div>
              ) : (
                cov.white.map((w) => (
                  <div key={w.first} className="space-y-2">
                    <p className="text-xs text-zinc-500">
                      You open <span className="font-mono text-zinc-300">1.{w.first}</span> — Black's most common replies:
                    </p>
                    <Chips gaps={w.replies} />
                    <GapList gaps={w.replies.filter((g) => !g.covered.length)} onOpen={onOpen} limit={4} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

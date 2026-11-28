import { useCallback, useEffect, useState } from 'react'
import { SAMPLES } from '../engine/samples'

export type Status = 'new' | 'raised' | 'proven' | 'mismatch'

export interface ProgramEntry {
  id: string
  file: string
  title: string
  era: string
  source: string
  builtIn: boolean
  status: Status
  runs?: number
  ms?: number
  updated?: number
}

const KEY = 'lazr.crypt.v1'

interface Saved {
  custom: ProgramEntry[]
  status: Record<string, Pick<ProgramEntry, 'status' | 'runs' | 'ms' | 'updated'>>
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Saved
  } catch {
    /* storage can be unavailable; start fresh */
  }
  return { custom: [], status: {} }
}

function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/\.[a-z]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'program'

export function useCrypt() {
  const [saved, setSaved] = useState<Saved>(load)
  useEffect(() => save(saved), [saved])

  const programs: ProgramEntry[] = [
    ...SAMPLES.map((s) => ({ id: slug(s.file), file: s.file, title: s.title, era: s.era, source: s.source, builtIn: true, status: 'new' as Status })),
    ...saved.custom,
  ].map((p) => ({ ...p, ...(saved.status[p.id] ?? {}) }))

  const add = useCallback(
    (file: string, source: string): string => {
      const taken = new Set([...SAMPLES.map((x) => slug(x.file)), ...saved.custom.map((c) => c.id)])
      const base = slug(file)
      let id = base
      let n = 2
      while (taken.has(id)) id = `${base}-${n++}`
      const entry: ProgramEntry = { id, file, title: file.replace(/\.[a-z]+$/i, ''), era: 'Added by you', source, builtIn: false, status: 'new', updated: Date.now() }
      setSaved((s) => ({ ...s, custom: [entry, ...s.custom] }))
      return id
    },
    [saved.custom],
  )

  const update = useCallback((id: string, source: string) => {
    setSaved((s) => ({ custom: s.custom.map((c) => (c.id === id ? { ...c, source, updated: Date.now() } : c)), status: { ...s.status, [id]: { status: 'new', updated: Date.now() } } }))
  }, [])

  const remove = useCallback((id: string) => {
    setSaved((s) => {
      const status = { ...s.status }
      delete status[id]
      return { custom: s.custom.filter((c) => c.id !== id), status }
    })
  }, [])

  const mark = useCallback((id: string, patch: Pick<ProgramEntry, 'status' | 'runs' | 'ms'>) => {
    setSaved((s) => ({ ...s, status: { ...s.status, [id]: { ...patch, updated: Date.now() } } }))
  }, [])

  /* sign out: forget everything this browser saved */
  const wipe = useCallback(() => {
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
    setSaved({ custom: [], status: {} })
  }, [])

  return { programs, add, update, remove, mark, wipe }
}

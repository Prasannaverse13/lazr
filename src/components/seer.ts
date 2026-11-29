/**
 * Seer AI. Calls our own /api/seer function. The OpenAI key lives on the server only.
 * Returns null when AI is off or fails, so the app always falls back to rule based notes.
 */
export async function askAI(cobol: string, question?: string): Promise<string | null> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 25_000)
  try {
    const res = await fetch('/api/seer', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cobol, question }),
      signal: ctl.signal,
    })
    if (!res.ok) return null
    const data = (await res.json()) as { text?: string }
    return data.text?.trim() || null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

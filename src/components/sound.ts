let ctx: AudioContext | null = null

/** Soft key click. More agents typing at once gives a slightly higher pitch. */
export function blip(voices = 1) {
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.value = 900 + Math.min(voices, 4) * 120 + Math.random() * 80
    g.gain.setValueAtTime(0.03, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.05)
  } catch {
    /* audio not available */
  }
}

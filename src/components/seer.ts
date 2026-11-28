/** Optional: Seer asks Claude for a plain English story of the program. Bring your own key. */
export async function askSeer(key: string, model: string, cobol: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
      messages: [
        {
          role: 'user',
          content: `You are Seer, part of Lazr, a crew that resurrects legacy code. In under 120 words and plain words, explain what this COBOL program does for the business, then list one risk a team should watch when moving it to TypeScript.\n\n${cobol}`,
        },
      ],
    }),
  })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  const data = (await res.json()) as { content: { type: string; text?: string }[] }
  return data.content.map((c) => c.text ?? '').join('').trim()
}

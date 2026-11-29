import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Runs /api/seer on `npm run dev` the same way Vercel runs it online.
function localApi(): Plugin {
  return {
    name: 'lazr-local-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      for (const k of ['OPENAI_API_KEY', 'OPENAI_MODEL', 'SEER_MAX_PER_HOUR']) if (env[k]) process.env[k] = env[k]
      server.middlewares.use('/api/seer', async (req, res) => {
        try {
          const chunks: Buffer[] = []
          for await (const c of req as IncomingMessage) chunks.push(c as Buffer)
          const headers: Record<string, string> = { 'content-type': 'application/json' }
          if (req.headers.origin) headers.origin = req.headers.origin
          const mod = await server.ssrLoadModule('/api/seer.ts')
          const post = req.method === 'POST'
          const r: Response = await mod.POST(new Request(`http://${req.headers.host}/api/seer`, { method: req.method, headers, body: post ? Buffer.concat(chunks) : undefined }))
          res.statusCode = r.status
          res.setHeader('content-type', 'application/json')
          res.end(await r.text())
        } catch {
          res.statusCode = 500
          res.end('{"error":"local_api"}')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApi()],
})

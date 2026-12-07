import 'dotenv/config'
import cors from 'cors'
import express from 'express'

const app = express()
app.use(cors({ origin: process.env.CORS_ALLOWED_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ status: 'UP', service: 'wolfy-ai-service', geminiConfigured: Boolean(process.env.GEMINI_API_KEY) })
})

app.post('/api/v1/chat', (_req, res) => {
  res.status(501).json({ error: 'NOT_IMPLEMENTED', message: 'Gemini integration is not yet configured' })
})

const port = Number(process.env.AI_PORT ?? 8091)
app.listen(port, () => console.log(`WOLFY AI service listening on port ${port}`))

import 'dotenv/config'
import cors from 'cors'
import express from 'express'

const app = express()
app.use(cors({ origin: process.env.CORS_ALLOWED_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json({ status: 'UP', service: 'wolfy-mcp-adapter' })
})

app.get('/api/v1/tools', (_req, res) => {
  res.json({ tools: [] })
})

const port = Number(process.env.MCP_PORT ?? 8090)
app.listen(port, () => console.log(`WOLFY MCP adapter listening on port ${port}`))

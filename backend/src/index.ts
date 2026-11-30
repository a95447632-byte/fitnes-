import cors from 'cors'
import express from 'express'
import { getDb } from './db.js'
import authRoutes from './routes/auth.js'
import crmRoutes from './routes/crm.js'
import faceRoutes from './routes/face.js'

const PORT = Number(process.env.PORT ?? 4000)
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173'

const app = express()

app.use(
  cors({
    origin: CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  }),
)
app.use(express.json({ limit: '10mb' }))

app.get('/api/health', (_req, res) => {
  const db = getDb()
  res.json({
    ok: true,
    service: 'olymp-fitness-backend',
    faceIdEnabled: true,
    membersCount: db.members.length,
    faceProfilesCount: db.faceProfiles.length,
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/face', faceRoutes)
app.use('/api', crmRoutes)

// Fallback error handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next
  console.error('[API Error]', err)
  res.status(500).json({ code: 'internal_error', message: 'Serverda kutilmagan xatolik' })
})

app.listen(PORT, () => {
  getDb()
  console.log(`OLYMP Fitness Face ID Backend running on http://localhost:${PORT}`)
})

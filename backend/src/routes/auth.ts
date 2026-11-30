import { Router } from 'express'
import { z } from 'zod'
import { getDb, hashPassword, mutateDb, uid } from '../db.js'
import { requireAuth, signToken, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const loginSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
})

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Login va parol talab qilinadi' })
    return
  }

  const key = parsed.data.login.trim().toLowerCase()
  const digits = key.replace(/\D/g, '')
  const db = getDb()

  const user = db.users.find((u) => {
    if (u.login.toLowerCase() === key) return true
    if (u.email && u.email.toLowerCase() === key) return true
    if (digits.length >= 9 && u.phone && u.phone.replace(/\D/g, '').endsWith(digits.slice(-9))) return true
    return false
  })

  if (!user || !user.isActive || user.passwordHash !== hashPassword(parsed.data.password)) {
    res.status(401).json({ code: 'login_invalid', message: 'Login yoki parol noto‘g‘ri' })
    return
  }

  mutateDb((dbx) => {
    const u = dbx.users.find((x) => x.id === user.id)
    if (u) u.lastLogin = new Date().toISOString()
  })

  const { passwordHash: _pw, ...pub } = user
  void _pw
  res.json({
    user: pub,
    accessToken: signToken(pub),
  })
})

const registerSchema = z.object({
  fullName: z.string().min(3),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  password: z.string().min(8),
  gender: z.enum(['male', 'female']).default('male'),
  birthDate: z.string().optional(),
  language: z.enum(['uz', 'ru']).default('uz'),
})

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Ma‘lumotlar noto‘g‘ri', issues: parsed.error.issues })
    return
  }
  const { fullName, phone, email, password, gender, birthDate, language } = parsed.data
  if (!phone && !email) {
    res.status(400).json({ code: 'contact_required', message: 'Telefon yoki email kiriting' })
    return
  }

  const db = getDb()
  if (phone && db.members.some((m) => m.phone === phone)) {
    res.status(409).json({ code: 'duplicate_phone', message: 'Bu telefon raqam allaqachon ro‘yxatdan o‘tgan' })
    return
  }
  if (email && db.users.some((u) => u.email?.toLowerCase() === email.toLowerCase())) {
    res.status(409).json({ code: 'duplicate_email', message: 'Bu email allaqachon band' })
    return
  }

  const result = mutateDb((dbx) => {
    const memberId = uid('m')
    const userId = uid('u')
    const login = (phone || email || memberId).toLowerCase()

    dbx.members.unshift({
      id: memberId,
      fullName: fullName.trim(),
      phone: phone ?? '',
      email,
      gender,
      birthDate,
      facePersonId: `FP-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      isActive: true,
    })

    const newUser = {
      id: userId,
      fullName: fullName.trim(),
      login,
      passwordHash: hashPassword(password),
      role: 'member' as const,
      language,
      isActive: true,
      phone,
      email,
      memberId,
    }
    dbx.users.unshift(newUser)

    const { passwordHash: _pw, ...pub } = newUser
    void _pw
    return { user: pub, accessToken: signToken(pub) }
  })

  res.status(201).json(result)
})

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user })
})

router.post('/refresh', requireAuth, (req: AuthRequest, res) => {
  const user = req.user!
  res.json({ user, accessToken: signToken(user) })
})

export default router

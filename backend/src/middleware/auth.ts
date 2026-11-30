import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { getDb } from '../db.js'
import type { PublicUser, Role } from '../types.js'

const JWT_SECRET = process.env.JWT_SECRET || 'olymp-fitness-super-secret-change-in-production'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '12h'

export interface AuthRequest extends Request {
  user?: PublicUser
}

export function signToken(user: PublicUser): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      memberId: user.memberId,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  )
}

export function verifyToken(token: string): { sub: string; role: Role } {
  return jwt.verify(token, JWT_SECRET) as { sub: string; role: Role }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ code: 'unauthorized', message: 'Authorization token talab qilinadi' })
    return
  }

  const token = header.slice(7).trim()
  try {
    const payload = verifyToken(token)
    const db = getDb()
    const user = db.users.find((u) => u.id === payload.sub && u.isActive)
    if (!user) {
      res.status(401).json({ code: 'unauthorized', message: 'Foydalanuvchi topilmadi yoki bloklangan' })
      return
    }
    const { passwordHash: _pw, ...pub } = user
    void _pw
    req.user = pub
    next()
  } catch {
    res.status(401).json({ code: 'unauthorized', message: 'Token yaroqsiz yoki muddati tugagan' })
  }
}

export function requireRoles(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ code: 'unauthorized', message: 'Avtorizatsiya kerak' })
      return
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ code: 'forbidden', message: 'Bu amal uchun ruxsat yo‘q' })
      return
    }
    next()
  }
}

/** Hardware Face ID terminallar (Hikvision/Dahua/ZKTeco) uchun API kalit yoki JWT tekshiruvi */
export function requireTerminalOrAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const apiKey = req.headers['x-terminal-key']
  const expectedKey = process.env.TERMINAL_API_KEY || 'olymp-terminal-key-2026'
  if (typeof apiKey === 'string' && apiKey === expectedKey) {
    next()
    return
  }
  requireAuth(req, res, next)
}

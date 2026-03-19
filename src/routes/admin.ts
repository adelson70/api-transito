import { Router, Request, Response, NextFunction } from 'express'
import { loginLimiter } from '../config/rateLimit'
import { validateCredentials } from '../services/authService'
import { getAnalysis, getPoints } from '../services/cacheLayer'
import * as configManager from '../services/configManager'

const router = Router()

// Auth middleware
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if ((req.session as any)?.authenticated) {
    next()
  } else {
    res.redirect('/painel/login')
  }
}

router.get('/login', (_req, res) => {
  res.render('login/login', { error: null })
})

router.post('/login', loginLimiter, (req, res) => {
  const { email, password } = req.body
  if (validateCredentials(email, password)) {
    (req.session as any).authenticated = true
    res.redirect('/painel/admin')
  } else {
    res.render('login/login', { error: 'Email ou senha incorretos.' })
  }
})

router.get('/admin', requireAuth, (_req, res) => {
  res.render('admin/index', {
    data: getAnalysis(),
    points: getPoints(),
    config: configManager.getConfig(),
    activePoints: configManager.getActivePoints(),
    error: null,
  })
})

router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/')
  })
})

module.exports = router

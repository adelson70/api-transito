import { rateLimit } from 'express-rate-limit'

export const loginLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LOGIN_WINDOW_MIN || 15) * 60 * 1000,
  max: Number(process.env.RATE_LOGIN_MAX || 5),
  message: 'Muitas tentativas de login. Tente novamente mais tarde.',
  standardHeaders: true,
  legacyHeaders: false,
})

export const statusLimiter = rateLimit({
  windowMs: Number(process.env.RATE_STATUS_WINDOW_MIN || 1) * 60 * 1000,
  max: Number(process.env.RATE_STATUS_MAX || 30),
  message: { error: 'Limite de requisições atingido. Tente novamente em instantes.' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const refreshLimiter = rateLimit({
  windowMs: Number(process.env.RATE_REFRESH_WINDOW_MIN || 10) * 60 * 1000,
  max: Number(process.env.RATE_REFRESH_MAX || 10),
  message: { error: 'Limite de refresh atingido. Tente novamente em alguns minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const pointsLimiter = rateLimit({
  windowMs: Number(process.env.RATE_POINTS_WINDOW_MIN || 10) * 60 * 1000,
  max: Number(process.env.RATE_POINTS_MAX || 20),
  message: { error: 'Limite de operações atingido. Tente novamente em alguns minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

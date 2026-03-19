import dotenv from 'dotenv'
dotenv.config()

import express from 'express'
import path from 'path'
import compression from 'compression'
import session from 'express-session'
import helmet from 'helmet'
import { loadMunicipiosDataset } from './services/ibgeService'
import { loadBR101Municipios } from './services/osmService'
import { loadCacheFromDisk } from './services/trafficService'
import { loadConfigFromCache, startPolling } from './services/configManager'
import { loadAuth } from './services/authService'

const app = express()
const PORT = process.env.PORT || 3000

// Trust proxy (Cloudflare tunnel)
app.set('trust proxy', 1)

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
      styleSrc: ["'self'", "'unsafe-inline'"],
    },
  },
}))

app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'views'))

app.use(compression())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'transito-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: false,
    maxAge: 8 * 60 * 60 * 1000, // 8 horas
  },
}))

// Routes
app.use('/painel', require('./routes/admin'))
app.use('/api', require('./routes/configApi'))
app.use('/api', require('./routes/api'))
app.use('/', require('./routes/web'))

// Startup
loadCacheFromDisk()
loadConfigFromCache()
loadAuth()

loadMunicipiosDataset().then(() => {
  loadBR101Municipios()
  startPolling()
  console.log('Polling inicial iniciado.')
})

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`)
})

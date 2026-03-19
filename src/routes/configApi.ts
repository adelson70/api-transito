import { Router, Request, Response, NextFunction } from 'express'
import { refreshLimiter, pointsLimiter } from '../config/rateLimit'
import * as ibgeService from '../services/ibgeService'
import * as configManager from '../services/configManager'
import { pollAllPoints, setRequestCount, getRequestStats } from '../services/trafficService'

const router = Router()

// Auth middleware para APIs protegidas
function requireApiAuth(req: Request, res: Response, next: NextFunction): void {
  if ((req.session as any)?.authenticated) {
    next()
  } else {
    res.status(401).json({ error: 'Não autorizado. Faça login em /painel/login' })
  }
}

// === Rotas públicas ===

router.get('/ibge/estados', async (_req: Request, res: Response) => {
  try {
    const estados = await ibgeService.getEstados()
    res.json(estados)
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/ibge/municipios/:uf', async (req: Request, res: Response) => {
  try {
    const municipios = await ibgeService.getMunicipios(req.params.uf as string)
    res.json(municipios)
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/points', (_req: Request, res: Response) => {
  res.json(configManager.getActivePoints())
})

router.get('/config', (_req: Request, res: Response) => {
  res.json(configManager.getConfig())
})

// === Rotas protegidas (requer login) ===

router.post('/points', requireApiAuth, pointsLimiter, (req: Request, res: Response) => {
  const { id, name, lat, lon, state } = req.body
  if (!id || !name || lat == null || lon == null || !state) {
    res.status(400).json({ error: 'Campos obrigatórios: id, name, lat, lon, state' })
    return
  }
  configManager.addPoint({ id, name, lat: Number(lat), lon: Number(lon), state })
  res.set('HX-Trigger', 'refreshDashboard')
  res.json(configManager.getConfig())
})

router.delete('/points/:id', requireApiAuth, (req: Request, res: Response) => {
  configManager.removePoint(req.params.id as string)
  res.set('HX-Trigger', 'refreshDashboard')
  res.json(configManager.getConfig())
})

router.put('/config', requireApiAuth, (req: Request, res: Response) => {
  const { intervalMinutes, autoRefresh } = req.body
  if (intervalMinutes != null) {
    configManager.setIntervalMinutes(Number(intervalMinutes))
  }
  if (autoRefresh != null) {
    configManager.setAutoRefresh(Boolean(autoRefresh))
  }
  res.set('HX-Trigger', 'configUpdated')
  res.json(configManager.getConfig())
})

router.post('/refresh', requireApiAuth, refreshLimiter, async (_req: Request, res: Response) => {
  try {
    await pollAllPoints(true)
    res.set('HX-Trigger', 'refreshDashboard')
    res.json({ success: true, timestamp: new Date() })
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

router.put('/request-count', requireApiAuth, (req: Request, res: Response) => {
  const { used } = req.body
  if (used == null) {
    res.status(400).json({ error: 'Campo obrigatório: used' })
    return
  }
  setRequestCount(Number(used))
  res.set('HX-Trigger', 'refreshDashboard')
  res.json(getRequestStats())
})

module.exports = router

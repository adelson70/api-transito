import { Router, Request, Response, NextFunction } from 'express'
import { refreshLimiter, pointsLimiter } from '../config/rateLimit'
import * as ibgeService from '../services/ibgeService'
import * as configManager from '../services/configManager'
import { pollAllPoints, setRequestCount, getRequestStats, fetchSinglePoint } from '../services/trafficService'
import { getBR101Coords } from '../services/osmService'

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

router.post('/points', requireApiAuth, pointsLimiter, async (req: Request, res: Response) => {
  const { id, name, lat, lon, state } = req.body
  if (!id || !name || lat == null || lon == null || !state) {
    res.status(400).json({ error: 'Campos obrigatórios: id, name, lat, lon, state' })
    return
  }

  // Usa coordenadas da BR-101 pré-calculadas (do JSON gerado pelo script)
  const ibgeId = parseInt(id.replace('ibge-', ''), 10)
  const br101 = getBR101Coords(ibgeId)
  const finalLat = br101 ? br101.lat : Number(lat)
  const finalLon = br101 ? br101.lon : Number(lon)

  const point = { id, name, lat: finalLat, lon: finalLon, state }
  configManager.addPoint(point)
  // Atualização otimista: busca dados do novo ponto antes de responder
  try { await fetchSinglePoint(point) } catch (e) { /* ponto aparece com erro */ }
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

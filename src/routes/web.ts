import { Router } from 'express'
import { getAnalysis, getPoints, getEtag, getCachedPublicHtml, setCachedPublicHtml, getCachedAdminHtml, setCachedAdminHtml } from '../services/cacheLayer'
import * as configManager from '../services/configManager'
import * as ibgeService from '../services/ibgeService'
import { isDataFresh, pollAllPoints } from '../services/trafficService'

const router = Router()

// Tela pública (somente leitura) — no-store impede cache no F5
router.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store')
  res.render('public/public', {
    data: getAnalysis(),
    points: getPoints(),
    intervalMinutes: configManager.getConfig().intervalMinutes,
    error: null,
  })
})

// Partial público (auto-refresh HTMX) — com cache HTML pré-renderizado
router.get('/partials/public-dashboard', async (req, res) => {
  // Se dados estão velhos, força polling antes de responder
  const config = configManager.getConfig()
  if (!isDataFresh(config.intervalMinutes)) {
    try { await pollAllPoints() } catch (e) { /* usa dados em cache mesmo */ }
  }

  const currentEtag = getEtag()

  if (req.headers['if-none-match'] === currentEtag) {
    res.status(304).end()
    return
  }

  let html = getCachedPublicHtml()
  if (!html) {
    // Renderiza e cacheia
    res.render('partials/public-dashboard/public-dashboard', {
      data: getAnalysis(),
      points: getPoints(),
      intervalMinutes: config.intervalMinutes,
    }, (err: Error | null, rendered: string) => {
      if (err) { res.status(500).send('Erro interno'); return }
      setCachedPublicHtml(rendered)
      res.set('ETag', currentEtag)
      res.set('Cache-Control', 'no-cache')
      res.send(rendered)
    })
    return
  }

  res.set('ETag', currentEtag)
  res.set('Cache-Control', 'no-cache')
  res.send(html)
})

// Partial admin (dashboard completo) — com cache HTML pré-renderizado
router.get('/partials/dashboard', async (req, res) => {
  // Se dados estão velhos, força polling antes de responder
  const config = configManager.getConfig()
  if (!isDataFresh(config.intervalMinutes)) {
    try { await pollAllPoints() } catch (e) { /* usa dados em cache mesmo */ }
  }

  const currentEtag = getEtag()

  if (req.headers['if-none-match'] === currentEtag) {
    res.status(304).end()
    return
  }

  let html = getCachedAdminHtml()
  if (!html) {
    res.render('partials/dashboard/dashboard', {
      data: getAnalysis(),
      points: getPoints(),
      config,
    }, (err: Error | null, rendered: string) => {
      if (err) { res.status(500).send('Erro interno'); return }
      setCachedAdminHtml(rendered)
      res.set('ETag', currentEtag)
      res.send(rendered)
    })
    return
  }

  res.set('ETag', currentEtag)
  res.send(html)
})

router.get('/partials/estados', async (_req, res) => {
  try {
    const estados = await ibgeService.getEstados()
    res.render('partials/estados', { estados })
  } catch {
    res.send('<option value="">Erro ao carregar estados</option>')
  }
})

router.get('/partials/municipios/:uf', async (req, res) => {
  try {
    const municipios = await ibgeService.getMunicipios(req.params.uf as string)
    res.render('partials/municipios', { municipios })
  } catch {
    res.send('<option value="">Erro ao carregar municipios</option>')
  }
})

module.exports = router

import { Router } from 'express'
import { statusLimiter } from '../config/rateLimit'
import { getApiJson, getEtag } from '../services/cacheLayer'

const router = Router()

router.get('/status', statusLimiter, (req, res) => {
  const currentEtag = getEtag()

  // Se o browser já tem a versão mais recente, retorna 304
  if (req.headers['if-none-match'] === currentEtag) {
    res.status(304).end()
    return
  }

  res.set('ETag', currentEtag)
  res.set('Cache-Control', 'public, max-age=60')
  res.type('json').send(getApiJson())
})

module.exports = router

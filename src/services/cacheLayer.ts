import { getLatestData, PointTrafficData } from './trafficService'
import { analyze, AnalysisResult } from './analyzer'
import * as configManager from './configManager'

export function getCacheAge(): { ageMs: number; timestamp: Date; ttlMs: number } {
  const ts = cacheTimestamp || Date.now()
  const ageMs = Date.now() - ts
  const config = configManager.getConfig()
  const ttlMs = config.intervalMinutes * 60 * 1000
  return { ageMs, timestamp: new Date(ts), ttlMs }
}

// Cache pré-computado — recalculado apenas quando o polling traz dados novos
let cachedAnalysis: AnalysisResult | null = null
let cachedPoints: PointTrafficData[] = []
let cachedApiJson: string | null = null
let cachedPublicHtml: string | null = null
let cachedAdminHtml: string | null = null
let cacheTimestamp = 0
let etag = '0'

/**
 * Invalida o cache. Chamado após pollAllPoints() e após add/remove de pontos.
 */
export function invalidateCache(): void {
  cachedAnalysis = null
  cachedPoints = []
  cachedApiJson = null
  cachedPublicHtml = null
  cachedAdminHtml = null
}

/**
 * Garante que o cache está atualizado. Se os dados mudaram, recalcula.
 */
function ensureFresh(): void {
  const points = getLatestData()
  // Checa se os dados mudaram comparando timestamps
  const latestTs = points.reduce((max, p) => Math.max(max, p.timestamp.getTime()), 0)
  if (latestTs === cacheTimestamp && cachedAnalysis) return

  cachedPoints = points
  cachedAnalysis = analyze(points)
  cacheTimestamp = latestTs
  etag = `"${cacheTimestamp.toString(36)}"` // ETag leve baseado no timestamp

  // Pré-serializa o JSON da API
  const config = configManager.getConfig()
  cachedApiJson = JSON.stringify({
    ...cachedAnalysis,
    cache: {
      updatedAt: new Date(cacheTimestamp).toISOString(),
      ttlSeconds: config.intervalMinutes * 60,
      pollingIntervalMinutes: config.intervalMinutes,
    },
    points: points.map(d => ({
      id: d.point.id,
      name: d.point.name,
      state: d.point.state,
      currentSpeed: d.currentSpeed,
      freeFlowSpeed: d.freeFlowSpeed,
      speedRatio: Math.round(d.speedRatio * 100) / 100,
      roadClosure: d.roadClosure,
      confidence: d.confidence,
      error: d.error || null,
      timestamp: d.timestamp,
    })),
  })

  // Invalida HTML cacheado (será re-renderizado no próximo request)
  cachedPublicHtml = null
  cachedAdminHtml = null
}

export function getAnalysis(): AnalysisResult {
  ensureFresh()
  return cachedAnalysis!
}

export function getPoints(): PointTrafficData[] {
  ensureFresh()
  return cachedPoints
}

export function getApiJson(): string {
  ensureFresh()
  return cachedApiJson!
}

export function getEtag(): string {
  ensureFresh()
  return etag
}

export function getCachedPublicHtml(): string | null {
  return cachedPublicHtml
}

export function setCachedPublicHtml(html: string): void {
  cachedPublicHtml = html
}

export function getCachedAdminHtml(): string | null {
  return cachedAdminHtml
}

export function setCachedAdminHtml(html: string): void {
  cachedAdminHtml = html
}

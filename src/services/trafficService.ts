import axios from 'axios'
import fs from 'fs'
import path from 'path'
import { MonitoringPoint } from '../config/points'
import { getActivePoints } from './configManager'

const CACHE_DIR = path.join(process.cwd(), 'data')
const CACHE_FILE = path.join(CACHE_DIR, 'cache.json')

export interface PointTrafficData {
  point: MonitoringPoint
  currentSpeed: number
  freeFlowSpeed: number
  speedRatio: number
  roadClosure: boolean
  confidence: number
  timestamp: Date
  error?: string
}

const store = new Map<string, PointTrafficData>()

let requestCount = 0
let countResetDate = new Date().toDateString()

function trackRequest(): void {
  const today = new Date().toDateString()
  if (today !== countResetDate) {
    requestCount = 0
    countResetDate = today
  }
  requestCount++
}

export function setRequestCount(value: number): void {
  requestCount = value
  saveCacheToDisk()
}

// === Cache JSON — estrutura centralizada ===
// Guarda tudo que o IndexedDB do browser guarda, para manter sincronizado

let cacheExtra: Record<string, any> = {}

export function saveCacheToDisk(): void {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true })
    const data: Record<string, any> = {
      points: {} as Record<string, any>,
      requestCount,
      countResetDate,
      savedAt: new Date().toISOString(),
      ...cacheExtra,
    }
    for (const [key, value] of store.entries()) {
      data.points[key] = { ...value, timestamp: value.timestamp.toISOString() }
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2))
  } catch (err: any) {
    console.error(`[Cache] Erro ao salvar: ${err.message}`)
  }
}

export function loadCacheFromDisk(): void {
  try {
    if (!fs.existsSync(CACHE_FILE)) return
    const data = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'))

    if (data.points) {
      for (const [key, value] of Object.entries(data.points) as [string, any][]) {
        store.set(key, { ...value, timestamp: new Date(value.timestamp) })
      }
    }
    if (data.requestCount != null) requestCount = data.requestCount
    if (data.countResetDate) countResetDate = data.countResetDate

    // Restaurar extras (config, ibge)
    const { points: _, requestCount: _r, countResetDate: _c, savedAt: _s, ...extras } = data
    cacheExtra = extras

    console.log(`[Cache] Carregado de ${CACHE_FILE} (${store.size} pontos, ${requestCount} reqs)`)
  } catch (err: any) {
    console.error(`[Cache] Erro ao carregar: ${err.message}`)
  }
}

export function setCacheExtra(key: string, value: any): void {
  cacheExtra[key] = value
  saveCacheToDisk()
}

export function getCacheExtra(key: string): any {
  return cacheExtra[key] ?? null
}

export function getRequestStats() {
  const today = new Date().toDateString()
  if (today !== countResetDate) {
    requestCount = 0
    countResetDate = today
  }
  return { used: requestCount, limit: 2500, remaining: Math.max(0, 2500 - requestCount) }
}

async function fetchPoint(point: MonitoringPoint): Promise<PointTrafficData> {
  const url = 'https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json'

  try {
    const { data } = await axios.get(url, {
      params: {
        key: process.env.TOMTOM_API_KEY,
        point: `${point.lat},${point.lon}`,
        unit: 'KMPH',
      },
      timeout: 10000,
    })
    trackRequest()

    const seg = data.flowSegmentData
    const freeFlow = seg.freeFlowSpeed || 1
    const current = seg.currentSpeed || 0

    return {
      point,
      currentSpeed: current,
      freeFlowSpeed: freeFlow,
      speedRatio: current / freeFlow,
      roadClosure: seg.roadClosure ?? false,
      confidence: seg.confidence ?? 0,
      timestamp: new Date(),
    }
  } catch (err: any) {
    const status = err.response?.status
    let errorMsg = err.message || 'Erro ao consultar API'
    if (status === 400) {
      errorMsg = 'Coordenadas inválidas — regenere: npx tsx scripts/gerar-br101.ts'
    }
    return {
      point,
      currentSpeed: 0,
      freeFlowSpeed: 0,
      speedRatio: 0,
      roadClosure: false,
      confidence: 0,
      timestamp: new Date(),
      error: errorMsg,
    }
  }
}

export function getLastPollTimestamp(): Date | null {
  let oldest: Date | null = null
  for (const data of store.values()) {
    if (!oldest || data.timestamp < oldest) {
      oldest = data.timestamp
    }
  }
  return oldest
}

export function isDataFresh(intervalMinutes: number): boolean {
  const last = getLastPollTimestamp()
  if (!last) return false
  const ageMs = Date.now() - last.getTime()
  return ageMs < intervalMinutes * 60 * 1000
}

export async function pollAllPoints(force = false): Promise<void> {
  // Importa aqui para evitar circular dependency no topo
  const { getConfig } = require('./configManager')
  const config = getConfig()

  if (!force && isDataFresh(config.intervalMinutes)) {
    console.log(`[${new Date().toISOString()}] Dados ainda válidos (< ${config.intervalMinutes}min). Pulando polling.`)
    return
  }

  const points = getActivePoints()
  console.log(`[${new Date().toISOString()}] Consultando ${points.length} pontos...`)

  const results = await Promise.allSettled(points.map(fetchPoint))

  for (const result of results) {
    if (result.status === 'fulfilled') {
      store.set(result.value.point.id, result.value)
    }
  }

  saveCacheToDisk()
  // Invalida cache pré-computado para forçar recálculo
  const { invalidateCache } = require('./cacheLayer')
  invalidateCache()
  console.log(`[${new Date().toISOString()}] Polling concluído.`)
}

export function getLatestData(): PointTrafficData[] {
  return Array.from(store.values())
}

export async function fetchSinglePoint(point: MonitoringPoint): Promise<PointTrafficData> {
  const result = await fetchPoint(point)
  store.set(result.point.id, result)
  saveCacheToDisk()
  const { invalidateCache } = require('./cacheLayer')
  invalidateCache()
  return result
}

export function removePointData(id: string): void {
  store.delete(id)
  const { invalidateCache } = require('./cacheLayer')
  invalidateCache()
}

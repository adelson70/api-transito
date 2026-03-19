import { MonitoringPoint, BR101_POINTS } from '../config/points'
import { pollAllPoints, removePointData, getRequestStats, getCacheExtra, setCacheExtra, saveCacheToDisk } from './trafficService'

let activePoints: MonitoringPoint[] = [...BR101_POINTS]
let intervalMinutes = 10
let autoRefresh = true
let pollingTimer: NodeJS.Timeout | null = null

export function loadConfigFromCache(): void {
  const saved = getCacheExtra('appConfig')
  if (!saved) return
  if (saved.activePoints?.length > 0) activePoints = saved.activePoints
  if (saved.intervalMinutes) intervalMinutes = saved.intervalMinutes
  if (saved.autoRefresh != null) autoRefresh = saved.autoRefresh
  console.log(`[Config] Restaurado do cache (${activePoints.length} pontos, ${intervalMinutes}min, auto=${autoRefresh})`)
}

function saveConfigToCache(): void {
  setCacheExtra('appConfig', { activePoints, intervalMinutes, autoRefresh })
}

export function getActivePoints(): MonitoringPoint[] {
  return [...activePoints]
}

export function addPoint(point: MonitoringPoint): void {
  if (activePoints.some(p => p.id === point.id)) return
  activePoints.push(point)
  saveConfigToCache()
  if (autoRefresh) restartPolling()
}

export function removePoint(id: string): void {
  activePoints = activePoints.filter(p => p.id !== id)
  removePointData(id)
  saveConfigToCache()
  if (autoRefresh) restartPolling()
}

export function getConfig() {
  return {
    intervalMinutes,
    autoRefresh,
    reqPerDay: calculateReqPerDay(),
    pointCount: activePoints.length,
    requestStats: getRequestStats(),
  }
}

export function setIntervalMinutes(minutes: number): void {
  if (minutes < 1) minutes = 1
  if (minutes > 1440) minutes = 1440
  intervalMinutes = minutes
  saveConfigToCache()
  if (autoRefresh) restartPolling()
}

export function setAutoRefresh(enabled: boolean): void {
  autoRefresh = enabled
  saveConfigToCache()
  if (enabled) {
    startPolling()
  } else {
    stopPolling()
  }
}

export function startPolling(): void {
  stopPolling()
  pollAllPoints()
  pollingTimer = setInterval(pollAllPoints, intervalMinutes * 60 * 1000)
}

export function stopPolling(): void {
  if (pollingTimer) {
    clearInterval(pollingTimer)
    pollingTimer = null
  }
}

export function calculateReqPerDay(): number {
  return Math.round(activePoints.length * (1440 / intervalMinutes))
}

function restartPolling(): void {
  if (autoRefresh) startPolling()
}

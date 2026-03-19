import { PointTrafficData } from './trafficService'

export interface Alert {
  pointId: string
  pointName: string
  state: string
  type: 'closure' | 'severe_slowdown' | 'moderate_slowdown'
  detail: string
  currentSpeed: number
  freeFlowSpeed: number
  speedRatio: number
}

export interface AnalysisResult {
  overallStatus: 'normal' | 'attention' | 'critical'
  alerts: Alert[]
  summary: string
  analyzedAt: Date
  pointCount: number
  anomalyCount: number
}

export function analyze(data: PointTrafficData[]): AnalysisResult {
  const alerts: Alert[] = []

  for (const item of data) {
    if (item.error) continue

    if (item.roadClosure) {
      alerts.push({
        pointId: item.point.id,
        pointName: item.point.name,
        state: item.point.state,
        type: 'closure',
        detail: `Rodovia fechada em ${item.point.name}`,
        currentSpeed: item.currentSpeed,
        freeFlowSpeed: item.freeFlowSpeed,
        speedRatio: item.speedRatio,
      })
    } else if (item.speedRatio < 0.2) {
      alerts.push({
        pointId: item.point.id,
        pointName: item.point.name,
        state: item.point.state,
        type: 'severe_slowdown',
        detail: `Lentidão severa em ${item.point.name} (${Math.round(item.currentSpeed)} km/h de ${Math.round(item.freeFlowSpeed)} km/h)`,
        currentSpeed: item.currentSpeed,
        freeFlowSpeed: item.freeFlowSpeed,
        speedRatio: item.speedRatio,
      })
    } else if (item.speedRatio < 0.5) {
      alerts.push({
        pointId: item.point.id,
        pointName: item.point.name,
        state: item.point.state,
        type: 'moderate_slowdown',
        detail: `Fluxo reduzido em ${item.point.name} (${Math.round(item.currentSpeed)} km/h de ${Math.round(item.freeFlowSpeed)} km/h)`,
        currentSpeed: item.currentSpeed,
        freeFlowSpeed: item.freeFlowSpeed,
        speedRatio: item.speedRatio,
      })
    }
  }

  const closures = alerts.filter(a => a.type === 'closure').length
  const severe = alerts.filter(a => a.type === 'severe_slowdown').length
  const moderate = alerts.filter(a => a.type === 'moderate_slowdown').length

  let overallStatus: AnalysisResult['overallStatus'] = 'normal'
  if (closures > 0 || severe >= 2) {
    overallStatus = 'critical'
  } else if (severe >= 1 || moderate >= 3) {
    overallStatus = 'attention'
  }

  const statesAffected = new Set(alerts.filter(a => a.type !== 'moderate_slowdown').map(a => a.state))
  let summary = 'Tráfego normal na BR-101.'

  if (overallStatus === 'critical') {
    summary = `${closures + severe} ponto(s) crítico(s) detectado(s) na BR-101 (${[...statesAffected].join(', ')}). Possível paralisação.`
    if (statesAffected.size >= 3) {
      summary += ' Padrão consistente com paralisação organizada.'
    }
  } else if (overallStatus === 'attention') {
    summary = `${alerts.length} anomalia(s) de tráfego detectada(s) na BR-101. Monitorando.`
  }

  return {
    overallStatus,
    alerts,
    summary,
    analyzedAt: new Date(),
    pointCount: data.length,
    anomalyCount: alerts.length,
  }
}

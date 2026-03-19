export interface MonitoringPoint {
  id: string
  name: string
  lat: number
  lon: number
  state: string
}

// Coordenadas em cima da BR-101 (extraídas do cache TomTom)
export const BR101_POINTS: MonitoringPoint[] = [
  { id: 'joinville', name: 'Joinville', lat: -26.3132455, lon: -48.8737086, state: 'SC' },
  { id: 'florianopolis', name: 'Florianópolis', lat: -27.5780865, lon: -48.6135128, state: 'SC' },
  { id: 'tubarao', name: 'Tubarão', lat: -28.4694372, lon: -49.0149176, state: 'SC' },
  { id: 'criciuma', name: 'Criciúma', lat: -28.7726896, lon: -49.3115236, state: 'SC' },
]

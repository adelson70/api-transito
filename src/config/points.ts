export interface MonitoringPoint {
  id: string
  name: string
  lat: number
  lon: number
  state: string
}

export const BR101_POINTS: MonitoringPoint[] = [
  { id: 'sao-paulo', name: 'São Paulo', lat: -23.5505, lon: -46.6333, state: 'SP' },
  { id: 'santos', name: 'Porto de Santos', lat: -23.9536, lon: -46.3331, state: 'SP' },
  { id: 'joinville', name: 'Joinville', lat: -26.3045, lon: -48.8487, state: 'SC' },
  { id: 'itajai', name: 'Itajaí', lat: -26.9078, lon: -48.6616, state: 'SC' },
  { id: 'florianopolis', name: 'Florianópolis', lat: -27.5954, lon: -48.5480, state: 'SC' },
  { id: 'criciuma', name: 'Criciúma', lat: -28.6775, lon: -49.3697, state: 'SC' },
  { id: 'tubarao', name: 'Tubarão', lat: -28.4669, lon: -49.0068, state: 'SC' },
]

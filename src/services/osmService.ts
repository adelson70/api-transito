import fs from 'fs'
import path from 'path'

const BR101_FILE = path.join(process.cwd(), 'data', 'br101-municipios.json')

// Sets/maps populados na inicialização
const br101MunicipioIds = new Set<number>()
const br101States = new Set<string>()
const br101Coords = new Map<number, { lat: number; lon: number }>()

/**
 * Carrega municípios da BR-101 a partir de data/br101-municipios.json
 * (gerado pelo script scripts/gerar-br101.ts)
 */
export function loadBR101Municipios(): void {
  if (!fs.existsSync(BR101_FILE)) {
    console.error(`[BR-101] Arquivo nao encontrado: ${BR101_FILE}`)
    console.error('[BR-101] Execute: npx tsx scripts/gerar-br101.ts')
    return
  }

  try {
    const cached = JSON.parse(fs.readFileSync(BR101_FILE, 'utf-8'))
    let hasBR101Coords = true
    for (const m of cached.municipios) {
      br101MunicipioIds.add(m.id)
      if (m.br101Lat != null && m.br101Lon != null) {
        br101Coords.set(m.id, { lat: m.br101Lat, lon: m.br101Lon })
      } else {
        hasBR101Coords = false
      }
    }
    if (!hasBR101Coords) {
      console.warn('[BR-101] JSON antigo sem coordenadas BR-101. Regenere: npx tsx scripts/gerar-br101.ts')
    }
    for (const uf of cached.states) {
      br101States.add(uf)
    }
    console.log(`[BR-101] Carregado: ${br101MunicipioIds.size} municipios em ${br101States.size} estados`)
  } catch (err: any) {
    console.error(`[BR-101] Erro ao carregar: ${err.message}`)
    console.error('[BR-101] Execute: npx tsx scripts/gerar-br101.ts')
  }
}

/** Verifica se um município (código IBGE) está na BR-101 */
export function isBR101Municipio(id: number): boolean {
  return br101MunicipioIds.has(id)
}

/** Verifica se um estado tem trechos da BR-101 */
export function isBR101State(sigla: string): boolean {
  return br101States.has(sigla)
}

/**
 * Retorna as coordenadas da BR-101 mais próximas de um município.
 * Dados pré-calculados pelo script gerar-br101.ts.
 */
export function getBR101Coords(municipioId: number): { lat: number; lon: number } | null {
  return br101Coords.get(municipioId) ?? null
}

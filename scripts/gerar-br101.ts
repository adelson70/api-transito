/**
 * Script independente para gerar data/br101-municipios.json
 *
 * Uso: npx tsx scripts/gerar-br101.ts
 *
 * 1. Baixa dataset de municípios brasileiros (IBGE + coordenadas)
 * 2. Consulta Overpass API (OpenStreetMap) estado por estado
 * 3. Cruza coordenadas dos municípios com nós da BR-101
 * 4. Salva resultado em data/br101-municipios.json
 */

import axios from 'axios'
import fs from 'fs'
import path from 'path'

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
const OUTPUT_FILE = path.join(process.cwd(), 'data', 'br101-municipios.json')
const DISTANCE_THRESHOLD_KM = 25

const BR101_STATES = ['RN', 'PB', 'PE', 'AL', 'SE', 'BA', 'ES', 'RJ', 'SP', 'PR', 'SC', 'RS']

const STATE_BBOXES: Record<string, [number, number, number, number]> = {
  RN: [-6.98, -37.26, -4.83, -34.73],
  PB: [-8.30, -38.77, -6.02, -34.79],
  PE: [-9.48, -41.36, -7.33, -34.85],
  AL: [-10.50, -37.55, -8.81, -35.17],
  SE: [-11.57, -38.25, -9.51, -36.35],
  BA: [-18.35, -46.62, -8.53, -37.34],
  ES: [-21.30, -41.88, -17.89, -39.67],
  RJ: [-23.37, -44.89, -20.76, -40.96],
  SP: [-25.31, -53.11, -19.78, -44.16],
  PR: [-26.72, -54.62, -22.52, -48.02],
  SC: [-29.39, -53.84, -25.95, -48.55],
  RS: [-33.75, -57.65, -27.08, -49.69],
}

const UF_CODES: Record<number, string> = {
  11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO',
  21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA',
  31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP',
  41: 'PR', 42: 'SC', 43: 'RS',
  50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF',
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

async function fetchBR101Nodes(uf: string): Promise<Array<{ lat: number; lon: number }>> {
  const bbox = STATE_BBOXES[uf]
  if (!bbox) return []

  const [south, west, north, east] = bbox
  const query = `
    [out:json][timeout:60];
    way["ref"~"BR-101"]["highway"](${south},${west},${north},${east});
    (._;>;);
    out body;
  `

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { data } = await axios.post(OVERPASS_URL, `data=${encodeURIComponent(query)}`, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 120000,
      })

      return data.elements
        .filter((e: any) => e.type === 'node' && e.lat && e.lon)
        .map((e: any) => ({ lat: e.lat, lon: e.lon }))
    } catch (err: any) {
      console.log(`  [RETRY ${attempt}/3] Erro: ${err.message}`)
      if (attempt < 3) {
        const wait = attempt * 5000
        console.log(`  Aguardando ${wait / 1000}s...`)
        await new Promise(r => setTimeout(r, wait))
      }
    }
  }

  return []
}

async function main() {
  const startTime = Date.now()
  console.log('===========================================')
  console.log(' Gerador de municipios na BR-101')
  console.log('===========================================')
  console.log()

  // Etapa 1: Baixar dataset de municipios
  console.log('[1/3] Baixando dataset de municipios brasileiros...')
  const url = 'https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json'

  let coordsMap: Map<number, { lat: number; lon: number; nome: string; uf: string }>
  try {
    const { data } = await axios.get<Array<{ codigo_ibge: number; nome: string; latitude: number; longitude: number; codigo_uf: number }>>(url, { timeout: 30000 })
    coordsMap = new Map()
    for (const entry of data) {
      coordsMap.set(entry.codigo_ibge, {
        lat: entry.latitude,
        lon: entry.longitude,
        nome: entry.nome,
        uf: UF_CODES[entry.codigo_uf] || '',
      })
    }
    console.log(`  OK: ${coordsMap.size} municipios carregados`)
  } catch (err: any) {
    console.error(`  FALHA: ${err.message}`)
    process.exit(1)
  }

  // Etapa 2: Consultar Overpass API por estado
  console.log()
  console.log('[2/3] Consultando OpenStreetMap (Overpass API) por estado...')
  console.log(`  Estados: ${BR101_STATES.join(', ')}`)
  console.log(`  Distancia maxima: ${DISTANCE_THRESHOLD_KM}km`)
  console.log()

  const allMunicipios: Array<{ id: number; nome: string; uf: string; lat: number; lon: number; br101Lat: number; br101Lon: number }> = []

  for (const uf of BR101_STATES) {
    process.stdout.write(`  ${uf}: buscando trechos da BR-101... `)

    const nodes = await fetchBR101Nodes(uf)
    if (nodes.length === 0) {
      console.log('NENHUM TRECHO ENCONTRADO')
      continue
    }

    process.stdout.write(`${nodes.length} nos... `)

    // Cruzar com municipios — encontrar o nó BR-101 mais próximo de cada cidade
    let count = 0
    for (const [id, mun] of coordsMap.entries()) {
      if (mun.uf !== uf) continue

      let closestNode: { lat: number; lon: number } | null = null
      let minDist = Infinity

      for (const node of nodes) {
        const dist = haversine(mun.lat, mun.lon, node.lat, node.lon)
        if (dist < minDist) {
          minDist = dist
          closestNode = node
        }
      }

      if (closestNode && minDist <= DISTANCE_THRESHOLD_KM) {
        allMunicipios.push({
          id, nome: mun.nome, uf: mun.uf,
          lat: mun.lat, lon: mun.lon,
          br101Lat: closestNode.lat, br101Lon: closestNode.lon,
        })
        count++
      }
    }

    console.log(`${count} municipios`)

    // Delay entre estados
    await new Promise(r => setTimeout(r, 2000))
  }

  // Etapa 3: Salvar resultado
  console.log()
  console.log('[3/3] Salvando resultado...')

  const result = {
    generatedAt: new Date().toISOString(),
    states: BR101_STATES,
    totalMunicipios: allMunicipios.length,
    municipios: allMunicipios.sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome)),
  }

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true })
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(result, null, 2))

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)

  console.log()
  console.log('===========================================')
  console.log(` Concluido em ${elapsed}s`)
  console.log(` Total: ${allMunicipios.length} municipios em ${BR101_STATES.length} estados`)
  console.log(` Arquivo: ${OUTPUT_FILE}`)
  console.log('===========================================')
  console.log()

  // Resumo por estado
  console.log('Resumo por estado:')
  for (const uf of BR101_STATES) {
    const count = allMunicipios.filter(m => m.uf === uf).length
    const names = allMunicipios.filter(m => m.uf === uf).map(m => m.nome).join(', ')
    console.log(`  ${uf}: ${count} municipios`)
    if (count > 0 && count <= 30) {
      console.log(`    ${names}`)
    }
  }
}

main().catch(err => {
  console.error('Erro fatal:', err.message)
  process.exit(1)
})

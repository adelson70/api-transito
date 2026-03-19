import axios from 'axios'
import { getCacheExtra, setCacheExtra } from './trafficService'
import { isBR101Municipio, isBR101State } from './osmService'

export interface Estado {
  id: number
  sigla: string
  nome: string
}

export interface MunicipioComCoords {
  id: number
  nome: string
  lat: number
  lon: number
  uf: string
}

interface DatasetEntry {
  codigo_ibge: number
  nome: string
  latitude: number
  longitude: number
  codigo_uf: number
}

const UF_CODES: Record<number, string> = {
  11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO',
  21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA',
  31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP',
  41: 'PR', 42: 'SC', 43: 'RS',
  50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF',
}

const coordsMap = new Map<number, { lat: number; lon: number; nome: string; uf: string }>()

export async function loadMunicipiosDataset(): Promise<void> {
  try {
    const url = 'https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json'
    const { data } = await axios.get<DatasetEntry[]>(url, { timeout: 30000 })

    for (const entry of data) {
      coordsMap.set(entry.codigo_ibge, {
        lat: entry.latitude,
        lon: entry.longitude,
        nome: entry.nome,
        uf: UF_CODES[entry.codigo_uf] || '',
      })
    }

    console.log(`[IBGE] Dataset carregado: ${coordsMap.size} municípios`)
  } catch (err: any) {
    console.error(`[IBGE] Erro ao carregar dataset: ${err.message}`)
  }
}

export function getCoords(codigoIbge: number) {
  return coordsMap.get(codigoIbge) || null
}


export async function getEstados(): Promise<Estado[]> {
  const cached = getCacheExtra('ibge_estados')
  let estados: Estado[]
  if (cached) {
    estados = cached
  } else {
    const { data } = await axios.get<Estado[]>(
      'https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome',
      { timeout: 10000 }
    )
    estados = data.map(e => ({ id: e.id, sigla: e.sigla, nome: e.nome }))
    setCacheExtra('ibge_estados', estados)
  }
  return estados.filter(e => isBR101State(e.sigla))
}

export async function getMunicipios(uf: string): Promise<MunicipioComCoords[]> {
  const cacheKey = 'ibge_mun_' + uf
  const cached = getCacheExtra(cacheKey)
  let municipios: MunicipioComCoords[]

  if (cached) {
    municipios = cached
  } else {
    const { data } = await axios.get<Array<{ id: number; nome: string }>>(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`,
      { timeout: 10000 }
    )

    municipios = data
      .map(m => {
        const coords = coordsMap.get(m.id)
        return {
          id: m.id,
          nome: m.nome,
          lat: coords?.lat ?? 0,
          lon: coords?.lon ?? 0,
          uf: coords?.uf ?? uf.toUpperCase(),
        }
      })
      .filter(m => m.lat !== 0 && m.lon !== 0)

    setCacheExtra(cacheKey, municipios)
  }

  return municipios.filter(m => isBR101Municipio(m.id))
}

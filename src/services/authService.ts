import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'

const AUTH_FILE = path.join(process.cwd(), 'data', 'auth.json')

interface AuthData {
  email: string
  password: string
}

let authData: AuthData | null = null

export function loadAuth(): void {
  try {
    if (!fs.existsSync(AUTH_FILE)) {
      fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true })
      const defaultAuth: AuthData = {
        email: 'admin@transito.com',
        password: bcrypt.hashSync('admin123', 10),
      }
      fs.writeFileSync(AUTH_FILE, JSON.stringify(defaultAuth, null, 2))
      authData = defaultAuth
      console.log('[Auth] Arquivo auth.json criado com credenciais padrão')
      return
    }

    const raw = fs.readFileSync(AUTH_FILE, 'utf-8')
    authData = JSON.parse(raw)
    console.log(`[Auth] Credenciais carregadas para ${authData!.email}`)
  } catch (err: any) {
    console.error(`[Auth] Erro ao carregar: ${err.message}`)
  }
}

export function validateCredentials(email: string, password: string): boolean {
  if (!authData) return false
  if (email !== authData.email) return false
  return bcrypt.compareSync(password, authData.password)
}

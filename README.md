# API Trânsito - Monitor de Tráfego em Tempo Real

*[English version below](#english-version)*

---

## Português

Sistema de monitoramento de tráfego rodoviário em tempo real com detecção automática de anomalias e possíveis paralisações. Utiliza a API TomTom Traffic Flow para coletar dados de velocidade em pontos estratégicos de rodovias brasileiras e analisa padrões que possam indicar bloqueios, greves ou congestionamentos críticos.

### Funcionalidades

- **Monitoramento em tempo real** — Polling configurável da API TomTom com análise automática
- **Detecção de anomalias** — Sistema de alertas em 3 níveis (Normal, Alerta, Crítico)
- **Detecção de paralisações organizadas** — Identifica padrões de bloqueio simultâneo em múltiplos estados
- **Dashboard público** — Visualização somente-leitura em `/` com auto-refresh via HTMX
- **Painel administrativo** — Interface protegida em `/painel/admin` para gerenciar pontos e configurações
- **Gerenciamento dinâmico de pontos** — Adicionar/remover cidades via integração com API do IBGE
- **Cache persistente** — Dados salvos em `data/cache.json`, sobrevive a reinicializações sem consumir requisições extras
- **Controle de cota** — Monitoramento de uso da API TomTom (limite: 2.500 req/dia no free tier)
- **Segurança** — Helmet, bcrypt, rate limiting, session com cookie httpOnly

### Stack

| Tecnologia | Uso |
|---|---|
| **Node.js + TypeScript** | Backend |
| **Express** | Framework web |
| **EJS** | Templates SSR |
| **HTMX** | Interatividade sem SPA |
| **TomTom Traffic API** | Dados de tráfego em tempo real |
| **IBGE API** | Listagem de estados e municípios |
| **Helmet** | Headers de segurança |
| **bcryptjs** | Hash de senhas |
| **express-rate-limit** | Proteção contra abuso |
| **express-session** | Gerenciamento de sessão |

### Pré-requisitos

- Node.js >= 18
- Chave da API TomTom (gratuita em [developer.tomtom.com](https://developer.tomtom.com))

### Instalação

```bash
git clone https://github.com/SEU_USUARIO/api-transito.git
cd api-transito
npm install
```

### Configuração

Crie um arquivo `.env` na raiz do projeto:

```env
TOMTOM_API_KEY=sua_chave_tomtom_aqui
PORT=3000
SESSION_SECRET=uma-chave-secreta-forte
```

| Variável | Descrição | Obrigatório |
|---|---|---|
| `TOMTOM_API_KEY` | Chave da API TomTom Traffic Flow | Sim |
| `PORT` | Porta do servidor (padrão: 3000) | Não |
| `SESSION_SECRET` | Segredo para criptografia de sessão | Sim em produção |

### Executando

**Desenvolvimento** (com hot-reload):

```bash
npm run dev
```

**Produção**:

```bash
npm run build
npm start
```

### Acessando

| URL | Descrição | Autenticação |
|---|---|---|
| `http://localhost:3000/` | Dashboard público (somente leitura) | Não |
| `http://localhost:3000/painel/login` | Tela de login do admin | — |
| `http://localhost:3000/painel/admin` | Painel administrativo | Sim |
| `http://localhost:3000/api/status` | Status em JSON | Não |

**Credenciais padrão do admin:**
- Email: `admin@transito.com`
- Senha: `admin123`

> As credenciais são salvas com hash bcrypt em `data/auth.json`. Altere a senha padrão em produção.

### Como Funciona

#### Coleta de Dados

O sistema consulta a [TomTom Traffic Flow API](https://developer.tomtom.com/traffic-api/documentation/traffic-flow/flow-segment-data) para cada ponto monitorado. A API retorna:

- **currentSpeed** — Velocidade atual no trecho (km/h)
- **freeFlowSpeed** — Velocidade em condições normais (km/h)
- **roadClosure** — Se a via está fechada

#### Análise de Anomalias

O ratio `currentSpeed / freeFlowSpeed` determina o status:

| Ratio | Status | Significado |
|---|---|---|
| >= 50% | **NORMAL** | Tráfego fluindo normalmente |
| 20% – 50% | **ALERTA** | Fluxo reduzido, possível congestionamento |
| < 20% | **CRÍTICO** | Lentidão severa, possível bloqueio |
| Via fechada | **FECHADA** | Fechamento reportado pela TomTom |

**Detecção de paralisação organizada**: quando 3+ estados diferentes apresentam alertas críticos simultaneamente, o sistema sugere padrão consistente com paralisação coordenada.

#### Gestão de Cota

A TomTom oferece **2.500 requisições/dia** no plano gratuito. O sistema calcula o consumo previsto:

```
req/dia = número_de_pontos × (1440 / intervalo_em_minutos)
```

Exemplo: 7 pontos com intervalo de 10 min = 7 × 144 = **1.008 req/dia**

O painel admin exibe o consumo em tempo real e alerta quando se aproxima do limite.

### API Endpoints

#### Públicos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/status` | Status atual com análise completa |
| GET | `/api/points` | Lista de pontos monitorados |
| GET | `/api/config` | Configuração atual |
| GET | `/api/ibge/estados` | Lista de estados brasileiros |
| GET | `/api/ibge/municipios/:uf` | Municípios de um estado com coordenadas |

#### Protegidos (requer login)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/points` | Adicionar ponto de monitoramento |
| DELETE | `/api/points/:id` | Remover ponto |
| PUT | `/api/config` | Alterar intervalo ou auto-refresh |
| POST | `/api/refresh` | Forçar atualização imediata |

#### Exemplo de resposta `/api/status`

```json
{
  "overallStatus": "normal",
  "alerts": [],
  "summary": "Tráfego normal na BR-101.",
  "analyzedAt": "2026-03-19T12:37:44.168Z",
  "pointCount": 7,
  "anomalyCount": 0,
  "requestStats": {
    "used": 7,
    "limit": 2500,
    "remaining": 2493
  },
  "points": [
    {
      "id": "sao-paulo",
      "name": "São Paulo",
      "state": "SP",
      "currentSpeed": 34,
      "freeFlowSpeed": 54,
      "speedRatio": 0.63,
      "roadClosure": false,
      "confidence": 1,
      "timestamp": "2026-03-19T12:37:44.157Z"
    }
  ]
}
```

### Pontos Monitorados por Padrão

| Cidade | Estado | Relevância |
|---|---|---|
| São Paulo | SP | Principal epicentro rodoviário |
| Porto de Santos | SP | Maior porto da América Latina |
| Joinville | SC | Polo industrial no norte de SC |
| Itajaí | SC | Porto de Itajaí, escoamento de carga |
| Florianópolis | SC | Capital de SC, entroncamento da BR-101 |
| Criciúma | SC | Polo econômico do sul de SC |
| Tubarão | SC | Corredor logístico do sul |

Pontos adicionais podem ser adicionados pelo painel admin selecionando qualquer município brasileiro via integração IBGE.

### Segurança

| Medida | Implementação |
|---|---|
| **Senha** | Hash bcrypt (10 rounds) |
| **Headers HTTP** | Helmet (CSP, X-Frame-Options, etc.) |
| **Sessão** | Cookie httpOnly, sameSite strict, 8h de expiração |
| **Rate limit login** | 5 tentativas por IP a cada 15 min |
| **Rate limit refresh** | 10 chamadas por IP a cada 10 min |
| **Rate limit pontos** | 20 operações por IP a cada 10 min |
| **APIs de escrita** | Requerem sessão autenticada |

### Cache e Persistência

O sistema utiliza `data/cache.json` como armazenamento persistente:

- **Dados de tráfego** — Última leitura de cada ponto com timestamp
- **Contador de requisições** — Controle diário de uso da API TomTom
- **Configuração** — Pontos ativos, intervalo, auto-refresh
- **Cache IBGE** — Estados e municípios já consultados

Ao reiniciar o servidor, os dados são restaurados do cache. Se os dados ainda estiverem dentro do intervalo configurado, **nenhuma requisição ao TomTom é feita** até o próximo ciclo.

### Estrutura do Projeto

```
api-transito/
├── app.ts                          # Ponto de entrada
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── scripts/
│   └── copy-views.js              # Copia EJS para dist/ no build
├── data/                           # Armazenamento persistente (gitignored)
│   ├── cache.json                 # Cache de tráfego + config + IBGE
│   └── auth.json                  # Credenciais admin (bcrypt)
└── src/
    ├── server.ts                  # Express + middleware + startup
    ├── config/
    │   └── points.ts              # Pontos padrão BR-101
    ├── services/
    │   ├── trafficService.ts      # TomTom API + cache em disco
    │   ├── analyzer.ts            # Lógica de detecção de anomalias
    │   ├── authService.ts         # Autenticação com bcrypt
    │   ├── configManager.ts       # Gerenciamento de config + polling
    │   └── ibgeService.ts         # Integração IBGE + dataset de coordenadas
    ├── routes/
    │   ├── admin.ts               # Login + painel admin
    │   ├── configApi.ts           # APIs protegidas (CRUD)
    │   ├── api.ts                 # API pública (/api/status)
    │   └── web.ts                 # Dashboard público + partials HTMX
    └── views/
        ├── public.ejs             # Dashboard público (somente leitura)
        ├── index.ejs              # Painel admin (completo)
        ├── login.ejs              # Formulário de login
        └── partials/
            ├── public-dashboard.ejs
            ├── dashboard.ejs
            ├── estados.ejs
            └── municipios.ejs
```

### Deploy (Railway)

1. Suba o código no GitHub
2. Crie um projeto no [Railway](https://railway.app) conectado ao repositório
3. Configure as variáveis de ambiente:
   ```
   TOMTOM_API_KEY=sua_chave
   SESSION_SECRET=chave-secreta-forte
   ```
4. Railway detecta Node.js automaticamente:
   - **Build**: `npm run build`
   - **Start**: `npm start`

No primeiro deploy, `data/auth.json` e `data/cache.json` são criados automaticamente.

### Limitações

- O sistema detecta **anomalias de tráfego**, não confirma a causa (pode ser acidente, obra, clima)
- Para confirmação de greves, o ideal é combinar com fontes de notícias e redes sociais
- O TomTom free tier limita a 2.500 requisições/dia
- Dados em `data/` podem ser perdidos em plataformas com disco efêmero (ex: Render free tier)

### Licença

MIT

---

<a id="english-version"></a>

## English Version

Real-time road traffic monitoring system with automatic anomaly detection and possible strike/blockage identification. Uses the TomTom Traffic Flow API to collect speed data at strategic points on Brazilian highways and analyzes patterns that may indicate blockages, strikes, or critical congestion.

### Features

- **Real-time monitoring** — Configurable TomTom API polling with automatic analysis
- **Anomaly detection** — 3-level alert system (Normal, Warning, Critical)
- **Organized strike detection** — Identifies simultaneous blockage patterns across multiple states
- **Public dashboard** — Read-only view at `/` with HTMX auto-refresh
- **Admin panel** — Protected interface at `/painel/admin` for managing points and settings
- **Dynamic point management** — Add/remove cities via IBGE (Brazilian Institute of Geography and Statistics) API integration
- **Persistent cache** — Data saved to `data/cache.json`, survives restarts without extra API requests
- **Quota control** — TomTom API usage monitoring (limit: 2,500 req/day on free tier)
- **Security** — Helmet, bcrypt, rate limiting, httpOnly session cookies

### Tech Stack

| Technology | Purpose |
|---|---|
| **Node.js + TypeScript** | Backend |
| **Express** | Web framework |
| **EJS** | SSR templates |
| **HTMX** | Interactivity without SPA |
| **TomTom Traffic API** | Real-time traffic data |
| **IBGE API** | Brazilian states and municipalities listing |
| **Helmet** | Security headers |
| **bcryptjs** | Password hashing |
| **express-rate-limit** | Abuse protection |
| **express-session** | Session management |

### Prerequisites

- Node.js >= 18
- TomTom API key (free at [developer.tomtom.com](https://developer.tomtom.com))

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/api-transito.git
cd api-transito
npm install
```

### Configuration

Create a `.env` file in the project root:

```env
TOMTOM_API_KEY=your_tomtom_key_here
PORT=3000
SESSION_SECRET=a-strong-secret-key
```

| Variable | Description | Required |
|---|---|---|
| `TOMTOM_API_KEY` | TomTom Traffic Flow API key | Yes |
| `PORT` | Server port (default: 3000) | No |
| `SESSION_SECRET` | Session encryption secret | Yes in production |

### Running

**Development** (with hot-reload):

```bash
npm run dev
```

**Production**:

```bash
npm run build
npm start
```

### Accessing

| URL | Description | Authentication |
|---|---|---|
| `http://localhost:3000/` | Public dashboard (read-only) | No |
| `http://localhost:3000/painel/login` | Admin login page | — |
| `http://localhost:3000/painel/admin` | Admin panel | Yes |
| `http://localhost:3000/api/status` | JSON status | No |

**Default admin credentials:**
- Email: `admin@transito.com`
- Password: `admin123`

> Credentials are stored with bcrypt hash in `data/auth.json`. Change the default password in production.

### How It Works

#### Data Collection

The system queries the [TomTom Traffic Flow API](https://developer.tomtom.com/traffic-api/documentation/traffic-flow/flow-segment-data) for each monitored point. The API returns:

- **currentSpeed** — Current speed on the segment (km/h)
- **freeFlowSpeed** — Speed under normal conditions (km/h)
- **roadClosure** — Whether the road is closed

#### Anomaly Analysis

The ratio `currentSpeed / freeFlowSpeed` determines the status:

| Ratio | Status | Meaning |
|---|---|---|
| >= 50% | **NORMAL** | Traffic flowing normally |
| 20% – 50% | **WARNING** | Reduced flow, possible congestion |
| < 20% | **CRITICAL** | Severe slowdown, possible blockage |
| Road closed | **CLOSED** | Closure reported by TomTom |

**Organized strike detection**: when 3+ different states show critical alerts simultaneously, the system flags a pattern consistent with a coordinated stoppage.

#### Quota Management

TomTom offers **2,500 requests/day** on the free plan. The system calculates expected consumption:

```
req/day = number_of_points × (1440 / interval_in_minutes)
```

Example: 7 points with a 10-min interval = 7 × 144 = **1,008 req/day**

The admin panel displays real-time consumption and warns when approaching the limit.

### API Endpoints

#### Public

| Method | Route | Description |
|---|---|---|
| GET | `/api/status` | Current status with full analysis |
| GET | `/api/points` | List of monitored points |
| GET | `/api/config` | Current configuration |
| GET | `/api/ibge/estados` | List of Brazilian states |
| GET | `/api/ibge/municipios/:uf` | Municipalities in a state with coordinates |

#### Protected (requires login)

| Method | Route | Description |
|---|---|---|
| POST | `/api/points` | Add monitoring point |
| DELETE | `/api/points/:id` | Remove point |
| PUT | `/api/config` | Change interval or auto-refresh |
| POST | `/api/refresh` | Force immediate update |

#### Example response `/api/status`

```json
{
  "overallStatus": "normal",
  "alerts": [],
  "summary": "Tráfego normal na BR-101.",
  "analyzedAt": "2026-03-19T12:37:44.168Z",
  "pointCount": 7,
  "anomalyCount": 0,
  "requestStats": {
    "used": 7,
    "limit": 2500,
    "remaining": 2493
  },
  "points": [
    {
      "id": "sao-paulo",
      "name": "São Paulo",
      "state": "SP",
      "currentSpeed": 34,
      "freeFlowSpeed": 54,
      "speedRatio": 0.63,
      "roadClosure": false,
      "confidence": 1,
      "timestamp": "2026-03-19T12:37:44.157Z"
    }
  ]
}
```

### Default Monitored Points

| City | State | Relevance |
|---|---|---|
| São Paulo | SP | Main road hub |
| Porto de Santos | SP | Largest port in Latin America |
| Joinville | SC | Industrial hub in northern SC |
| Itajaí | SC | Port of Itajaí, cargo flow |
| Florianópolis | SC | Capital of SC, BR-101 junction |
| Criciúma | SC | Economic hub in southern SC |
| Tubarão | SC | Southern logistics corridor |

Additional points can be added through the admin panel by selecting any Brazilian municipality via IBGE integration.

### Security

| Measure | Implementation |
|---|---|
| **Password** | bcrypt hash (10 rounds) |
| **HTTP Headers** | Helmet (CSP, X-Frame-Options, etc.) |
| **Session** | httpOnly cookie, sameSite strict, 8h expiry |
| **Login rate limit** | 5 attempts per IP every 15 min |
| **Refresh rate limit** | 10 calls per IP every 10 min |
| **Points rate limit** | 20 operations per IP every 10 min |
| **Write APIs** | Require authenticated session |

### Cache & Persistence

The system uses `data/cache.json` as persistent storage:

- **Traffic data** — Latest reading for each point with timestamp
- **Request counter** — Daily TomTom API usage tracking
- **Configuration** — Active points, interval, auto-refresh
- **IBGE cache** — Previously queried states and municipalities

On server restart, data is restored from cache. If data is still within the configured interval, **no TomTom requests are made** until the next cycle.

### Project Structure

```
api-transito/
├── app.ts                          # Entry point
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── scripts/
│   └── copy-views.js              # Copies EJS to dist/ on build
├── data/                           # Persistent storage (gitignored)
│   ├── cache.json                 # Traffic + config + IBGE cache
│   └── auth.json                  # Admin credentials (bcrypt)
└── src/
    ├── server.ts                  # Express + middleware + startup
    ├── config/
    │   └── points.ts              # Default BR-101 points
    ├── services/
    │   ├── trafficService.ts      # TomTom API + disk cache
    │   ├── analyzer.ts            # Anomaly detection logic
    │   ├── authService.ts         # Authentication with bcrypt
    │   ├── configManager.ts       # Config management + polling
    │   └── ibgeService.ts         # IBGE integration + coordinates dataset
    ├── routes/
    │   ├── admin.ts               # Login + admin panel
    │   ├── configApi.ts           # Protected APIs (CRUD)
    │   ├── api.ts                 # Public API (/api/status)
    │   └── web.ts                 # Public dashboard + HTMX partials
    └── views/
        ├── public.ejs             # Public dashboard (read-only)
        ├── index.ejs              # Admin panel (full)
        ├── login.ejs              # Login form
        └── partials/
            ├── public-dashboard.ejs
            ├── dashboard.ejs
            ├── estados.ejs
            └── municipios.ejs
```

### Deploy (Railway)

1. Push your code to GitHub
2. Create a project on [Railway](https://railway.app) connected to your repository
3. Set environment variables:
   ```
   TOMTOM_API_KEY=your_key
   SESSION_SECRET=a-strong-secret-key
   ```
4. Railway auto-detects Node.js:
   - **Build**: `npm run build`
   - **Start**: `npm start`

On first deploy, `data/auth.json` and `data/cache.json` are created automatically.

### Limitations

- The system detects **traffic anomalies**, it does not confirm the cause (could be an accident, construction, weather)
- For strike confirmation, ideally combine with news sources and social media
- TomTom free tier is limited to 2,500 requests/day
- Data in `data/` may be lost on platforms with ephemeral disk (e.g., Render free tier)

### License

MIT

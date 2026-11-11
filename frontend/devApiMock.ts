// Локальная подмена /api для npm run dev. В сборку и на Staging не входит.
// Настоящий бэкенд подключается отдельной задачей.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

interface MockSite {
  id: string
  owner_user_id: string
  owner_org_id: null
  name: string
  address_text: string
  location: { lat: number; lon: number }
  is_active: boolean
  created_at: string
  updated_at: string
  positions_count: number
  has_active_deals: boolean
}

const OWNER = '77c9c674-47c7-4200-a3c1-3d35dc005871'

const sites = new Map<string, MockSite>([
  site('site-1', 'Склад на Ленина', 'ул. Ленина, 12', 55.7602, 37.6085, true, 8, false, '2026-10-12T08:30:00Z'),
  site('site-2', 'База «Южная»', 'Южное шоссе, 4', 55.7381, 37.6702, true, 15, true, '2026-10-20T11:05:00Z'),
  site('site-3', 'Объект на Мира', 'пр. Мира, 31', 55.7309, 37.5868, true, 3, false, '2026-09-02T09:00:00Z'),
  site('site-4', 'Гараж на Садовой', 'ул. Садовая, 7', 55.7746, 37.6779, false, 2, false, '2026-08-18T14:12:00Z'),
  site('00000000-0000-4000-8000-000000000001', 'Учебный склад', 'Вымышленный город, Учебная улица, 1', 55.751244, 37.618423, true, 3, false, '2026-10-01T00:00:00Z'),
  site('00000000-0000-4000-8000-000000000002', 'Учебный гараж', 'Вымышленный город, Примерная улица, 2', 55.76, 37.64, false, 0, false, '2026-10-02T00:00:00Z'),
])

function site(
  id: string,
  name: string,
  address: string,
  lat: number,
  lon: number,
  active: boolean,
  positions: number,
  deals: boolean,
  createdAt: string,
): [string, MockSite] {
  return [
    id,
    {
      id,
      owner_user_id: OWNER,
      owner_org_id: null,
      name,
      address_text: address,
      location: { lat, lon },
      is_active: active,
      created_at: createdAt,
      updated_at: createdAt,
      positions_count: positions,
      has_active_deals: deals,
    },
  ]
}

const me = {
  email: 'roman@example.com',
  name: 'Роман П.',
  registered: true,
  user: {
    id: OWNER,
    keycloak_id: 'mock-keycloak',
    role: 'both',
    phone: '+70000000000',
    email: 'roman@example.com',
    full_name: 'Роман Петров',
    company_name: null,
    created_at: '2026-01-15T10:00:00Z',
  },
}

function send(res: ServerResponse, status: number, body: unknown) {
  const payload = body == null ? '' : JSON.stringify(body)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(payload)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function samePoint(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  return Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const path = url.pathname.replace(/\/$/, '')
  const method = req.method ?? 'GET'

  if (path === '/api/v1/auth/me' && method === 'GET') {
    send(res, 200, me)
    return true
  }
  if (path === '/api/v1/auth/logout' && method === 'POST') {
    send(res, 200, null)
    return true
  }

  const card = path.match(/^\/api\/v1\/sites\/([^/]+)$/)
  const activate = path.match(/^\/api\/v1\/sites\/([^/]+)\/activate$/)
  const id = decodeURIComponent((activate ?? card)?.[1] ?? '')
  if (!id) return false

  const current = sites.get(id)
  if (!current) {
    send(res, 404, { message: 'Площадка не найдена' })
    return true
  }
  if (req.headers['x-organization-id']) {
    send(res, 404, { message: 'Площадка не найдена' })
    return true
  }

  if (activate && method === 'POST') {
    current.is_active = true
    current.updated_at = new Date().toISOString()
    send(res, 200, current)
    return true
  }

  if (card && method === 'GET') {
    send(res, 200, current)
    return true
  }

  if (card && method === 'DELETE') {
    if (current.has_active_deals) {
      send(res, 409, { message: 'Нельзя деактивировать: по позициям площадки есть активные сделки' })
      return true
    }
    current.is_active = false
    current.updated_at = new Date().toISOString()
    send(res, 200, current)
    return true
  }

  if (card && method === 'PATCH') {
    const raw = await readBody(req)
    const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    if ('is_active' in body) {
      send(res, 400, { message: 'Статус меняется отдельным действием' })
      return true
    }
    if ('owner_user_id' in body || 'owner_org_id' in body) {
      send(res, 400, { message: 'Владельца площадки изменить нельзя' })
      return true
    }
    if ('name' in body && (typeof body.name !== 'string' || !body.name.trim())) {
      send(res, 400, { message: 'Введите название' })
      return true
    }
    if ('address_text' in body && (typeof body.address_text !== 'string' || !body.address_text.trim())) {
      send(res, 400, { message: 'Введите адрес' })
      return true
    }
    if ('location' in body) {
      const location = body.location as { lat?: unknown; lon?: unknown } | null
      const lat = Number(location?.lat)
      const lon = Number(location?.lon)
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        send(res, 400, { message: 'Укажите корректную точку на карте' })
        return true
      }
      if (current.has_active_deals && !samePoint(current.location, { lat, lon })) {
        send(res, 409, { message: 'Точку нельзя изменить: по позициям площадки есть активные сделки' })
        return true
      }
      current.location = { lat, lon }
    }
    if (typeof body.name === 'string') current.name = body.name.trim()
    if (typeof body.address_text === 'string') current.address_text = body.address_text.trim()
    current.updated_at = new Date().toISOString()
    send(res, 200, current)
    return true
  }

  return false
}

export function mockSitesApi(): Plugin {
  return {
    name: 'mock-sites-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res)
          .then((handled) => {
            if (!handled) next()
          })
          .catch((error: unknown) => {
            next(error instanceof Error ? error : new Error('mock api'))
          })
      })
    },
  }
}

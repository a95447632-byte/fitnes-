import { useAuthStore } from '@/store/auth'

export class HttpError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? ''
}

export function isRemoteApiEnabled(): boolean {
  return Boolean(getApiBaseUrl())
}

/**
 * Zamonaviy backend REST API (NestJS / FastAPI) bilan ishlash uchun tayyor HTTP klient.
 * Har bir so'rovga avtomatik `Authorization: Bearer <JWT>` qo'shadi.
 */
export async function httpRequest<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new HttpError('no_backend', 'VITE_API_URL sozlanmagan (mock rejim faol)', 500)
  }

  const token = useAuthStore.getState().accessToken
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    credentials: 'include', // httpOnly refresh cookie uchun
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401) {
    useAuthStore.getState().logout()
    throw new HttpError('unauthorized', 'Sessiya muddati tugagan', 401)
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new HttpError(
      (data as { code?: string }).code ?? 'api_error',
      (data as { message?: string }).message ?? res.statusText,
      res.status,
    )
  }
  return data as T
}

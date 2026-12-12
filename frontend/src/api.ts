// Backend se baat karne ka ek hi jagah. Token yahin se har request ke saath jaata hai.
export type Role = 'user' | 'admin'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

const TOKEN_KEY = 'eventhub_token'
const USER_KEY = 'eventhub_user'

/** Server ke error ko status code ke saath rakhta hai. */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Login ki details browser me save rakhta hai, taaki refresh par logout na ho. */
export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  user: (): User | null => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User | null
    } catch {
      return null
    }
  },
  save: (token: string, user: User) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
}

/** Backend ko call karta hai (/api/...). Error aaye to ApiError throw karta hai. */
export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  const token = session.token()
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    // Token expire ya galat ho to user ko login page par bhej do
    if (res.status === 401 && token) window.dispatchEvent(new Event('eventhub:logout'))
    throw new ApiError(res.status, (data as { error?: string }).error ?? 'Something went wrong')
  }
  return data as T
}
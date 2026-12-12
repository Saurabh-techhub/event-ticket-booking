import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, session, type User } from './api'

interface AuthState {
  user: User | null
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(session.user())

  // Token expire hone par api.ts ye event bhejta hai
  useEffect(() => {
    const onLogout = () => {
      session.clear()
      setUser(null)
    }
    window.addEventListener('eventhub:logout', onLogout)
    return () => window.removeEventListener('eventhub:logout', onLogout)
  }, [])

  async function login(email: string, password: string) {
    const data = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    session.save(data.token, data.user)
    setUser(data.user)
  }

  async function register(name: string, email: string, password: string) {
    await api('/auth/register', { method: 'POST', body: { name, email, password } })
    await login(email, password) // register ke baad seedha login
  }

  function logout() {
    session.clear()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
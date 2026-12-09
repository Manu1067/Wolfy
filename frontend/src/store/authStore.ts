import { create } from 'zustand'
import { ApiRequestError, fetchCurrentUser, logoutAllSessions, logoutCurrentSession, refreshTokens } from '../api/authApi'
import type { AuthTokenResponse, UserProfile } from '../types/auth'

const STORAGE_KEY = 'wolfy_auth_session_v1'

interface StoredSession {
  accessToken: string
  refreshToken: string
  sessionId: string
  user: UserProfile
}

function loadStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as StoredSession
  } catch {
    return null
  }
}

function persistSession(session: StoredSession | null) {
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEY)
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  sessionId: string | null
  user: UserProfile | null
  setAuthSession: (response: AuthTokenResponse) => void
  setUser: (user: UserProfile) => void
  clearSession: () => void
  ensureFreshAccessToken: () => Promise<string | null>
  syncCurrentUser: () => Promise<void>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
}

const initial = typeof window !== 'undefined' ? loadStoredSession() : null

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initial?.accessToken ?? null,
  refreshToken: initial?.refreshToken ?? null,
  sessionId: initial?.sessionId ?? null,
  user: initial?.user ?? null,

  setAuthSession: (response) => {
    const next: StoredSession = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      sessionId: response.sessionId,
      user: response.user,
    }
    persistSession(next)
    set(next)
  },

  setUser: (user) => {
    const { accessToken, refreshToken, sessionId } = get()
    if (accessToken && refreshToken && sessionId) {
      persistSession({ accessToken, refreshToken, sessionId, user })
    }
    set({ user })
  },

  clearSession: () => {
    persistSession(null)
    set({ accessToken: null, refreshToken: null, sessionId: null, user: null })
  },

  ensureFreshAccessToken: async () => {
    const { accessToken, refreshToken, setAuthSession, clearSession } = get()
    if (!accessToken || !refreshToken) {
      return null
    }
    try {
      const user = await fetchCurrentUser(accessToken)
      get().setUser(user)
      return accessToken
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        try {
          const refreshed = await refreshTokens(refreshToken)
          setAuthSession(refreshed)
          return refreshed.accessToken
        } catch {
          clearSession()
          return null
        }
      }
      return accessToken
    }
  },

  syncCurrentUser: async () => {
    await get().ensureFreshAccessToken()
  },

  logout: async () => {
    const { accessToken, clearSession } = get()
    if (accessToken) {
      try {
        await logoutCurrentSession(accessToken)
      } catch {
        // Clear local session regardless of server response
      }
    }
    clearSession()
  },

  logoutAll: async () => {
    const { accessToken, clearSession } = get()
    if (accessToken) {
      try {
        await logoutAllSessions(accessToken)
      } catch {
        // Clear local session regardless of server response
      }
    }
    clearSession()
  },
}))

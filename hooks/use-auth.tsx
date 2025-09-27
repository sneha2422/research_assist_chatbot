"use client"

import { useState, useEffect, createContext, useContext, type ReactNode } from "react"
import { type User } from "@/lib/auth"

interface AuthContextType {
  user: User | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<{ user: User | null; error: string | null }>
  signUp: (email: string, password: string, name: string) => Promise<{ user: User | null; error: string | null }>
  signOut: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  useEffect(() => {
    // Load user from localStorage on mount
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("auth_user")
      if (stored) setUser(JSON.parse(stored))
    }
    setIsLoading(false)
  }, [])

  const signIn = async (email: string, password: string) => {
    console.log("[v0] Attempting sign in with:", email)
    try {
      const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'signin', email, password }) })
      const data = await res.json()
      if (res.ok && data.user) {
        setUser(data.user)
        localStorage.setItem('auth_user', JSON.stringify(data.user))
        return { user: data.user, error: null }
      }
      return { user: null, error: data.error || 'Sign in failed' }
    } catch (err) {
      return { user: null, error: String(err) }
    }
  }

  const signUp = async (email: string, password: string, name: string) => {
    console.log("[v0] Attempting sign up with:", email, name)
    try {
      const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'signup', email, password, name }) })
      const data = await res.json()
      if (res.ok && data.user) {
        setUser(data.user)
        localStorage.setItem('auth_user', JSON.stringify(data.user))
        return { user: data.user, error: null }
      }
      return { user: null, error: data.error || 'Sign up failed' }
    } catch (err) {
      return { user: null, error: String(err) }
    }
  }

  const signOut = () => {
    console.log("[v0] Signing out user:", user?.email)
    setUser(null)
    if (typeof window !== 'undefined') localStorage.removeItem('auth_user')
  }

  return <AuthContext.Provider value={{ user, isLoading, signIn, signUp, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

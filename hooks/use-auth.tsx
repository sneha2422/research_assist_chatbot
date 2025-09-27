"use client"

import { useState, useEffect, createContext, useContext, type ReactNode } from "react"
import { AuthService, type User } from "@/lib/auth"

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
  const authService = AuthService.getInstance()

  useEffect(() => {
    // Check for existing user on mount
    const currentUser = authService.getCurrentUser()
    setUser(currentUser)
    setIsLoading(false)
  }, [])

  const signIn = async (email: string, password: string) => {
    console.log("[v0] Attempting sign in with:", email)
    const result = await authService.signIn(email, password)
    if (result.user) {
      setUser(result.user)
      console.log("[v0] Sign in successful:", result.user)
    } else {
      console.log("[v0] Sign in failed:", result.error)
    }
    return result
  }

  const signUp = async (email: string, password: string, name: string) => {
    console.log("[v0] Attempting sign up with:", email, name)
    const result = await authService.signUp(email, password, name)
    if (result.user) {
      setUser(result.user)
      console.log("[v0] Sign up successful:", result.user)
    } else {
      console.log("[v0] Sign up failed:", result.error)
    }
    return result
  }

  const signOut = () => {
    console.log("[v0] Signing out user:", user?.email)
    authService.signOut()
    setUser(null)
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

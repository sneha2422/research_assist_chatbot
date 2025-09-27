// Mock authentication system for the research assistant chatbot
export interface User {
  id: string
  email: string
  name: string
}

export interface AuthState {
  user: User | null
  isLoading: boolean
}

// Mock user data
const mockUsers = [
  { id: "1", email: "demo@example.com", password: "demo123", name: "Demo User" },
  { id: "2", email: "researcher@example.com", password: "research123", name: "Research Assistant" },
]

const getStoredUsers = () => {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("mock_users")
    if (stored) {
      return JSON.parse(stored)
    }
  }
  return mockUsers
}

const saveStoredUsers = (users: any[]) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("mock_users", JSON.stringify(users))
  }
}

export class AuthService {
  private static instance: AuthService
  private currentUser: User | null = null

  static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService()
    }
    return AuthService.instance
  }

  async signIn(email: string, password: string): Promise<{ user: User | null; error: string | null }> {
    console.log("[v0] Attempting sign in with:", email)

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    const allUsers = getStoredUsers()
    const mockUser = allUsers.find((u: any) => u.email === email && u.password === password)

    if (mockUser) {
      this.currentUser = { id: mockUser.id, email: mockUser.email, name: mockUser.name }
      localStorage.setItem("auth_user", JSON.stringify(this.currentUser))
      console.log("[v0] Sign in successful:", this.currentUser)
      return { user: this.currentUser, error: null }
    }

    console.log("[v0] Sign in failed: Invalid email or password")
    return { user: null, error: "Invalid email or password" }
  }

  async signUp(email: string, password: string, name: string): Promise<{ user: User | null; error: string | null }> {
    console.log("[v0] Attempting sign up with:", email, name)

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    const allUsers = getStoredUsers()
    const existingUser = allUsers.find((u: any) => u.email === email)
    if (existingUser) {
      return { user: null, error: "User already exists" }
    }

    const newUser = { id: Date.now().toString(), email, password, name }
    const updatedUsers = [...allUsers, newUser]
    saveStoredUsers(updatedUsers)

    this.currentUser = { id: newUser.id, email: newUser.email, name: newUser.name }
    localStorage.setItem("auth_user", JSON.stringify(this.currentUser))
    console.log("[v0] Sign up successful:", this.currentUser)

    return { user: this.currentUser, error: null }
  }

  signOut(): void {
    console.log("[v0] Signing out user:", this.currentUser?.email)
    this.currentUser = null
    localStorage.removeItem("auth_user")
  }

  getCurrentUser(): User | null {
    if (this.currentUser) return this.currentUser

    // Check localStorage
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("auth_user")
      if (stored) {
        this.currentUser = JSON.parse(stored)
        return this.currentUser
      }
    }

    return null
  }

  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null
  }
}

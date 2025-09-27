"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/hooks/use-auth"
import { Brain, Search, Sparkles, Zap } from "lucide-react"
import { useRouter } from "next/navigation"

export function WelcomePage() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const { signIn, signUp } = useAuth()
  const router = useRouter()

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    const formData = new FormData(e.currentTarget)
    const email = formData.get("email") as string
    const password = formData.get("password") as string

    console.log("[v0] Sign in attempt:", email) // Added debug logging
    const result = await signIn(email, password)
    if (result.error) {
      setError(result.error)
      console.log("[v0] Sign in error:", result.error) // Added debug logging
    } else {
      console.log("[v0] Sign in success, redirecting to chat") // Added debug logging
      router.push("/chat")
    }
    setIsLoading(false)
  }

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    const formData = new FormData(e.currentTarget)
    const email = formData.get("email") as string
    const password = formData.get("password") as string
    const name = formData.get("name") as string

    const result = await signUp(email, password, name)
    if (result.error) {
      setError(result.error)
    } else {
      router.push("/chat")
    }
    setIsLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
              <Brain className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Research Assistant AI
            </h1>
          </div>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto text-balance">
            Your intelligent research companion powered by advanced AI. Get instant answers, explore complex topics, and
            accelerate your research workflow.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <div className="text-center p-6 rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm">
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 w-fit mx-auto mb-4">
              <Search className="h-6 w-6 text-blue-500" />
            </div>
            <h3 className="font-semibold mb-2">Intelligent Search</h3>
            <p className="text-sm text-muted-foreground">
              Advanced AI-powered search that understands context and provides comprehensive answers
            </p>
          </div>
          <div className="text-center p-6 rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm">
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 w-fit mx-auto mb-4">
              <Sparkles className="h-6 w-6 text-purple-500" />
            </div>
            <h3 className="font-semibold mb-2">Smart Analysis</h3>
            <p className="text-sm text-muted-foreground">
              Break down complex topics into digestible insights with citations and sources
            </p>
          </div>
          <div className="text-center p-6 rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm">
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/20 w-fit mx-auto mb-4">
              <Zap className="h-6 w-6 text-green-500" />
            </div>
            <h3 className="font-semibold mb-2">Instant Results</h3>
            <p className="text-sm text-muted-foreground">
              Get immediate responses with real-time research and fact-checking capabilities
            </p>
          </div>
        </div>

        {/* Authentication Forms */}
        <div className="max-w-md mx-auto">
          <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
            <CardHeader className="text-center">
              <CardTitle>Get Started</CardTitle>
              <CardDescription>
                Sign in to your account or create a new one to begin your research journey
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="signin" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Sign In</TabsTrigger>
                  <TabsTrigger value="signup">Sign Up</TabsTrigger>
                </TabsList>

                <TabsContent value="signin" className="space-y-4">
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="signin-email">Email</Label>
                      <Input
                        id="signin-email"
                        name="email"
                        type="email"
                        placeholder="demo@example.com"
                        required
                        className="bg-background/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signin-password">Password</Label>
                      <Input
                        id="signin-password"
                        name="password"
                        type="password"
                        placeholder="demo123"
                        required
                        className="bg-background/50"
                      />
                    </div>
                    {error && (
                      <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-3">
                        {error}
                      </div>
                    )}
                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? "Signing in..." : "Sign In"}
                    </Button>
                  </form>
                  <div className="text-xs text-muted-foreground text-center p-3 bg-muted/30 rounded-md">
                    Demo credentials: demo@example.com / demo123
                  </div>
                </TabsContent>

                <TabsContent value="signup" className="space-y-4">
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="signup-name">Full Name</Label>
                      <Input
                        id="signup-name"
                        name="name"
                        type="text"
                        placeholder="John Doe"
                        required
                        className="bg-background/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-email">Email</Label>
                      <Input
                        id="signup-email"
                        name="email"
                        type="email"
                        placeholder="john@example.com"
                        required
                        className="bg-background/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-password">Password</Label>
                      <Input
                        id="signup-password"
                        name="password"
                        type="password"
                        placeholder="Create a secure password"
                        required
                        className="bg-background/50"
                      />
                    </div>
                    {error && (
                      <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-3">
                        {error}
                      </div>
                    )}
                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? "Creating account..." : "Create Account"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

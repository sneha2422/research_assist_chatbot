"use client"

import { AuthGuard } from "@/components/auth-guard"
import { WelcomePage } from "@/components/welcome-page"

export default function Home() {
  return (
    <AuthGuard requireAuth={false}>
      <WelcomePage />
    </AuthGuard>
  )
}

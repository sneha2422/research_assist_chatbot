import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { action, email, password, name } = body

    if (action === 'signin') {
      const user = await prisma.user.findUnique({ where: { email } })
      if (!user || user.password !== password) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
      return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } })
    }

    if (action === 'signup') {
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) return NextResponse.json({ error: 'User exists' }, { status: 409 })
      const newUser = await prisma.user.create({ data: { email, password, name } })
      return NextResponse.json({ user: { id: newUser.id, email: newUser.email, name: newUser.name } })
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ status: 'ok' })
}

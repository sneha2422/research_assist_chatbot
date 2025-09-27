import { NextResponse } from 'next/server'
import { ChatService } from '@/lib/chat'
import { prisma } from '@/lib/prisma'

// Persist sessions to disk using server-store. The ChatService in lib/chat.ts
// continues to act as the runtime in-memory store; we persist after each POST.

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sessionId = searchParams.get('sessionId')

  const chatService = ChatService.getInstance()

  if (sessionId) {
    const session = chatService.getSession(sessionId)
    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    return NextResponse.json({ session })
  }
  // Load sessions from database and merge with in-memory sessions
  try {
    const dbSessions = await prisma.chatSession.findMany({ include: { messages: true } })
    // convert DB shapes to frontend-friendly sessions
    const persisted = dbSessions.map((s: any) => ({
      id: s.id,
      title: s.title,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      messages: s.messages.map((m: any) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        sources: m.sources,
        attachments: m.attachments,
        analysisData: m.analysis,
      })),
    }))

    const inMemory = chatService.getSessions()
    const map = new Map<string, any>()
    persisted.forEach((s: any) => map.set(s.id, s))
    inMemory.forEach((s: any) => map.set(s.id, s))
    const sessions = Array.from(map.values())
    return NextResponse.json({ sessions })
  } catch (err) {
    console.error('[v0] Error loading sessions from DB', err)
    return NextResponse.json({ sessions: chatService.getSessions() })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { sessionId, content, options } = body
    if (!content) return NextResponse.json({ error: 'Missing content' }, { status: 400 })

    const chatService = ChatService.getInstance()
    const id = sessionId || chatService.createNewSession()

    // If client requested to include uploaded files, fetch their contents
    let filesForContext: any[] = []
    if (options && options.includeFiles && Array.isArray(options.fileIds)) {
      try {
        const dbFiles = await prisma.file.findMany({ where: { id: { in: options.fileIds } } })
  filesForContext = dbFiles.map((f: any) => ({ id: f.id, name: f.name, content: f.content }))
      } catch (err) {
        console.warn('[v0] failed to load files for context', err)
      }
    }

    // If a Flask generation proxy is configured, forward the request to it to produce the assistantMessage
    let assistantMessage: any
  // Prefer explicit env var, but during local development default to the Flask dev server
  // so the frontend will proxy to Flask without requiring extra env setup.
  const flaskUrl = process.env.FLASK_SERVER_URL || (process.env.NODE_ENV !== 'production' ? 'http://localhost:5001' : undefined)
    if (flaskUrl) {
      try {
        const resp = await fetch(`${flaskUrl.replace(/\/$/, '')}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content, files: filesForContext }),
        })
        if (resp.ok) {
          const data = await resp.json()
          assistantMessage = data.assistantMessage
        } else {
          console.warn('[v0] Flask proxy returned non-ok', resp.status)
        }
      } catch (err) {
        console.warn('[v0] Error calling Flask proxy', err)
      }
    }

    // Fallback to a server-side generator if Flask proxy not configured or failed.
    // We avoid calling the client-only ChatService.sendMessage on the server.
    if (!assistantMessage) {
      // simple server-side summarizer: prefer uploaded file content, else summarize the user content
      const gather = [] as string[]
      for (const f of filesForContext) {
        if (f.content) gather.push(String(f.content))
      }
      const sourceText = gather.length ? gather.join('\n\n') : content
      // pick first couple of sentences as a concise reply
      const sentences = String(sourceText).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) || [String(sourceText)]
      const reply = sentences.slice(0, 2).join(' ').trim()
      assistantMessage = {
        id: (Date.now() + Math.floor(Math.random() * 1000)).toString(),
        role: 'assistant',
        content: reply || `Thanks — here's a concise summary: ${String(content).slice(0, 200)}`,
        timestamp: new Date().toISOString(),
        sources: gather.length ? [{ title: 'uploaded files', snippet: String(gather[0]).slice(0, 200) }] : undefined,
      }
    }

    // Persist session and message to DB
    try {
      // ensure session exists in DB
      let dbSession = await prisma.chatSession.findUnique({ where: { id } })
      if (!dbSession) {
        dbSession = await prisma.chatSession.create({ data: { id, title: content.slice(0, 50) } })
      }

      // save assistant message to DB
      // Prisma schema stores sources/attachments/analysis as String?; ensure we store
      // JSON-serialized strings when the assistantMessage has objects/arrays.
      const serializeForPrisma = (v: any) => {
        if (v === undefined || v === null) return undefined
        if (typeof v === 'string') return v
        try {
          return JSON.stringify(v)
        } catch (e) {
          return String(v)
        }
      }

      await prisma.message.create({
        data: {
          id: assistantMessage.id,
          role: assistantMessage.role,
          content: assistantMessage.content,
          timestamp: assistantMessage.timestamp,
          sessionId: dbSession.id,
          sources: serializeForPrisma(assistantMessage.sources),
          attachments: serializeForPrisma((assistantMessage as any).attachments),
          analysis: serializeForPrisma(assistantMessage.analysisData || assistantMessage.analysis),
        },
      })
    } catch (err) {
      console.error('[v0] Error saving to DB:', err)
    }

    return NextResponse.json({ assistantMessage, sessionId: id })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

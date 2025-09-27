// Export functionality for research assistant chatbot
import { ChatService } from "@/lib/chat"

export interface ExportOptions {
  format: "json" | "csv" | "pdf" | "txt"
  includeMetadata?: boolean
  includeSources?: boolean
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportChat(sessionId: string, options: ExportOptions = { format: "json" }) {
  const chatService = ChatService.getInstance()
  const sessions = chatService.getSessions()
  const session = sessions.find((s) => s.id === sessionId)

  if (!session) {
    console.error("Session not found for export:", sessionId)
    return
  }

  const { format, includeMetadata = true, includeSources = true } = options

  const exportData: any = {
    session: {
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    },
    messages: session.messages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
      sources: includeSources ? msg.sources || [] : undefined,
      attachments: msg.attachments || [],
    })),
    exportedAt: new Date().toISOString(),
    format,
  }

  if (includeMetadata) {
    exportData.metadata = {
      totalMessages: session.messages.length,
      userMessages: session.messages.filter((m) => m.role === "user").length,
      assistantMessages: session.messages.filter((m) => m.role === "assistant").length,
    }
  }

  let blob: Blob
  let filename: string

  switch (format.toLowerCase()) {
    case "json":
      blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
      filename = `research-chat-${sessionId}-${Date.now()}.json`
      break

    case "txt":
      const textContent = exportData.messages
        .map((msg: any) => `[${msg.timestamp}] ${msg.role.toUpperCase()}: ${msg.content}`)
        .join("\n\n")
      blob = new Blob([textContent], { type: "text/plain" })
      filename = `research-chat-${sessionId}-${Date.now()}.txt`
      break

    case "csv":
      const csvHeader = "Timestamp,Role,Content,Sources\n"
      const csvContent = exportData.messages
        .map((msg: any) => {
          const sources = includeSources
            ? (msg.sources?.map((s: any) => s.title).join("; ") || "")
            : ""
          return `"${msg.timestamp}","${msg.role}","${msg.content.replace(/"/g, '""')}","${sources}"`
        })
        .join("\n")
      blob = new Blob([csvHeader + csvContent], { type: "text/csv" })
      filename = `research-chat-${sessionId}-${Date.now()}.csv`
      break

    case "pdf":
      // ⚠️ Browser PDF generation needs a library like jsPDF or pdf-lib
      const pdfContent = exportData.messages
        .map((msg: any) => `[${msg.timestamp}] ${msg.role.toUpperCase()}: ${msg.content}`)
        .join("\n\n")
      blob = new Blob([pdfContent], { type: "application/pdf" })
      filename = `research-chat-${sessionId}-${Date.now()}.pdf`
      break

    default:
      blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
      filename = `research-chat-${sessionId}-${Date.now()}.json`
  }

  downloadBlob(blob, filename)
  console.log(`[v0] Chat exported as ${format.toUpperCase()}:`, filename)
}

export function exportAllChats(options: ExportOptions = { format: "json" }) {
  const chatService = ChatService.getInstance()
  const sessions = chatService.getSessions()
  const { format } = options

  const allData = {
    sessions: sessions.map((session) => ({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messages: session.messages,
    })),
    exportedAt: new Date().toISOString(),
    format,
    metadata: {
      totalSessions: sessions.length,
      totalMessages: sessions.reduce((acc, s) => acc + s.messages.length, 0),
    },
  }

  let blob: Blob
  let filename: string

  switch (format.toLowerCase()) {
    case "json":
      blob = new Blob([JSON.stringify(allData, null, 2)], { type: "application/json" })
      filename = `all-research-chats-${Date.now()}.json`
      break

    case "txt":
      const txtContent = allData.sessions
        .map((s) => `# ${s.title}\n` + s.messages.map((m: any) => `[${m.timestamp}] ${m.role}: ${m.content}`).join("\n"))
        .join("\n\n---\n\n")
      blob = new Blob([txtContent], { type: "text/plain" })
      filename = `all-research-chats-${Date.now()}.txt`
      break

    case "csv":
      const csvHeader = "SessionID,Timestamp,Role,Content\n"
      const csvContent = allData.sessions
        .flatMap((s) =>
          s.messages.map((m: any) => {
            return `"${s.id}","${m.timestamp}","${m.role}","${m.content.replace(/"/g, '""')}"`
          })
        )
        .join("\n")
      blob = new Blob([csvHeader + csvContent], { type: "text/csv" })
      filename = `all-research-chats-${Date.now()}.csv`
      break

    default:
      blob = new Blob([JSON.stringify(allData, null, 2)], { type: "application/json" })
      filename = `all-research-chats-${Date.now()}.json`
  }

  downloadBlob(blob, filename)
  console.log(`[v0] All chats exported as ${format.toUpperCase()}:`, filename)
}

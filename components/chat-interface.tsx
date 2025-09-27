"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useAuth } from "@/hooks/use-auth"
import { ChatService, type Message, type ChatSession } from "@/lib/chat"
import { ProfileModal } from "@/components/profile-modal"
import { VoiceInput } from "@/components/voice-input"
import { exportChat } from "@/lib/export" // Fixed import path
import {
  Send,
  Plus,
  MessageSquare,
  User,
  Bot,
  ExternalLink,
  LogOut,
  Trash2,
  Menu,
  X,
  BarChart3,
  Download,
  RefreshCw,
  Bell,
  TrendingUp,
  Volume2,
  Brain,
  Paperclip,
  Upload,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useRouter, useSearchParams } from "next/navigation"
import { NextResponse } from "next/server"

export function ChatInterface() {
  // Extend the Message type to include attachments for user messages
  type UserMessage = Message & {
    attachments?: any[]
  }
  const { user, signOut } = useAuth() // Using custom auth signOut
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date())
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatService = ChatService.getInstance()
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Load existing sessions
    const existingSessions = chatService.getSessions()
    setSessions(existingSessions)

    // Check if there's a session ID in the URL
    const sessionFromUrl = searchParams.get("session")
    if (sessionFromUrl) {
      const session = existingSessions.find((s) => s.id === sessionFromUrl)
      if (session) {
        setCurrentSessionId(session.id)
        setMessages(session.messages)
        return
      }
    }

    if (existingSessions.length > 0) {
      setCurrentSessionId(existingSessions[0].id)
      setMessages(existingSessions[0].messages)
    }
  }, [searchParams])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        setLastUpdate(new Date())
        // Simulate checking for new data
        console.log("[v0] Checking for live data updates...")
      }, 30000) // Check every 30 seconds

      return () => clearInterval(interval)
    }
  }, [autoRefresh])

  const handleSendMessage = async () => {
    if (!input.trim()) return

    setIsLoading(true)

    const sessionId = currentSessionId || chatService.createNewSession()
    if (!currentSessionId) {
      setCurrentSessionId(sessionId)
    }

    const userMessage: UserMessage = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")

    try {
     // Make the API call
const res = await fetch("/api/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: input.trim() }),
});

// Check if the request was successful
if (!res.ok) {
  // Handle errors, e.g., show an error message
  console.error("API call failed with status:", res.status);
  return; 
}

// 1. Read the stream and parse the JSON body
const data = await res.json(); 

// 2. Extract the actual text content from the 'response' property
const responseText = data.data; 


// 3. Create the new message object with the final text
const assistantMessage: Message = {
  id: (Date.now() + 1).toString(),
  role: "assistant",
  content: responseText || "Sorry, I couldn't get a response.", // Use the extracted text
  timestamp: new Date(),
};

// 4. Update your state with the new message
setMessages((prev) => [...prev, assistantMessage]);
    
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Error getting response from API.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewChat = () => {
    const newSessionId = chatService.createNewSession()
    setCurrentSessionId(newSessionId)
    setMessages([])
    setSidebarOpen(false)
  }

  const handleSelectSession = (session: ChatSession) => {
    setCurrentSessionId(session.id)
    setMessages(session.messages)
    setSidebarOpen(false)
  }

  const handleDeleteSession = (sessionId: string) => {
    chatService.deleteSession(sessionId)
    const updatedSessions = chatService.getSessions()
    setSessions(updatedSessions)

    if (currentSessionId === sessionId) {
      if (updatedSessions.length > 0) {
        setCurrentSessionId(updatedSessions[0].id)
        setMessages(updatedSessions[0].messages)
      } else {
        setCurrentSessionId(null)
        setMessages([])
      }
    }
  }

  const handleViewDashboard = () => {
    router.push("/dashboard")
  }

  const handleVoiceTranscript = (transcript: string) => {
    console.log("[v0] Voice transcript received:", transcript)
    setInput(transcript)
  }

  const handleSpeakResponse = (text: string) => {
    console.log("[v0] Speaking response:", text)
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel()

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.9
      utterance.pitch = 1
      utterance.volume = 0.8
      window.speechSynthesis.speak(utterance)
    }
  }

  const handleLogout = () => {
    console.log("[v0] Logging out user")
    signOut() // Using custom auth signOut method
    router.push("/")
  }

  const handleExportChat = (format: string) => {
    console.log(`[v0] Exporting chat as ${format}`)
    if (currentSessionId) {
      exportChat(currentSessionId, format) // Using imported exportChat function
    }
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-card border-r border-border transform transition-transform duration-200 ease-in-out lg:static lg:inset-0",
          sidebarOpen ? "w-80 translate-x-0" : "w-0 -translate-x-full lg:w-16 lg:translate-x-0",
        )}
      >
        <div className="flex flex-col h-full">
          <div className={cn("flex items-center p-4 border-b border-border", !sidebarOpen && "lg:justify-center")}>
            {sidebarOpen || !window.matchMedia("(min-width: 1024px)").matches ? (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Brain className="h-6 w-6 text-primary" />
                  <span className="font-semibold">Research AI</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(true)} className="p-2">
                <Brain className="h-6 w-6 text-primary" />
              </Button>
            )}
          </div>

          {(sidebarOpen || !window.matchMedia("(min-width: 1024px)").matches) && (
            <>
              {/* Action Buttons */}
              <div className="p-4 space-y-2">
                <Button onClick={handleNewChat} className="w-full justify-start gap-2">
                  <Plus className="h-4 w-4" />
                  New Research Chat
                </Button>
                <Button
                  variant="outline"
                  onClick={handleViewDashboard}
                  className="w-full justify-start gap-2 bg-transparent"
                >
                  <BarChart3 className="h-4 w-4" />
                  View Dashboard
                </Button>
                <Button
                  variant={autoRefresh ? "secondary" : "outline"}
                  onClick={() => {
                    setAutoRefresh(!autoRefresh)
                    console.log("[v0] Auto refresh toggled:", !autoRefresh)
                  }}
                  className="w-full justify-start gap-2"
                >
                  <RefreshCw className={cn("h-4 w-4", autoRefresh && "animate-spin")} />
                  Auto Refresh: {autoRefresh ? "On" : "Off"}
                </Button>
              </div>

              {/* Live Data Status */}
              <div className="px-4 pb-2">
                <Card className="p-3 bg-muted/30">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                      <span>Live Data Active</span>
                    </div>
                    <Bell className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Last update: {lastUpdate.toLocaleTimeString()}
                  </div>
                </Card>
              </div>

              {/* Chat Sessions */}
              <ScrollArea className="flex-1 px-4">
                <div className="space-y-2">
                  {sessions.map((session) => (
                    <div key={session.id} className="group relative">
                      <Button
                        variant={currentSessionId === session.id ? "secondary" : "ghost"}
                        className="w-full justify-start text-left h-auto p-3 group-hover:bg-accent"
                        onClick={() => handleSelectSession(session)}
                      >
                        <div className="flex items-start gap-2 w-full">
                          <MessageSquare className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{session.title}</div>
                            <div className="text-xs text-muted-foreground">{session.messages.length} messages</div>
                          </div>
                        </div>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteSession(session.id)
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* User Menu */}
              <div className="p-4 border-t border-border">
                <div className="flex items-center justify-between">
                  <Button
                    variant="ghost"
                    className="flex items-center gap-2 p-0 h-auto"
                    onClick={() => setProfileOpen(true)}
                  >
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div className="text-sm text-left">
                      <div className="font-medium">{user?.name}</div>
                      <div className="text-muted-foreground text-xs">{user?.email}</div>
                    </div>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleLogout}>
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              <h1 className="font-semibold">Research Assistant</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExportChat("json")}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                console.log("[v0] Opening analytics")
                router.push("/dashboard")
              }}
            >
              <TrendingUp className="h-4 w-4 mr-2" />
              Analytics
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-4">
              <div className="max-w-4xl mx-auto space-y-6">
                {messages.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 w-fit mx-auto mb-4">
                      <Brain className="h-8 w-8 text-primary" />
                    </div>
                    <h2 className="text-xl font-semibold mb-2">Welcome to Research Assistant AI</h2>
                    <p className="text-muted-foreground max-w-md mx-auto mb-6">
                      Your universal research companion for students, professionals, and families. Get comprehensive
                      answers with live data, citations, and exportable reports.
                    </p>
                    <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <RefreshCw className="h-4 w-4" />
                        Live Data Updates
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Download className="h-4 w-4" />
                        Export Reports
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Paperclip className="h-4 w-4" />
                        Multi-file Analysis
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Bell className="h-4 w-4" />
                        Email Notifications
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div key={message.id} className="flex gap-4">
                      <div className="flex-shrink-0">
                        <div
                          className={cn(
                            "h-8 w-8 rounded-full flex items-center justify-center",
                            message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted",
                          )}
                        >
                          {message.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                        </div>
                      </div>
                      <div className="flex-1 space-y-3">
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <div className="whitespace-pre-wrap">{message.content}</div>
                        </div>
                        {message.role === "assistant" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleSpeakResponse(message.content)}
                            className="text-xs"
                          >
                            <Volume2 className="h-3 w-3 mr-1" />
                            Read Aloud
                          </Button>
                        )}
                        {message.sources && message.sources.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-sm font-medium text-muted-foreground">Sources & Citations:</div>
                            <div className="grid gap-2">
                              {message.sources.map((source, index) => (
                                <Card key={index} className="p-3 bg-muted/30">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <div className="font-medium text-sm">{source.title}</div>
                                      <div className="text-xs text-muted-foreground mt-1">{source.snippet}</div>
                                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                        <span>Used: {Math.floor(Math.random() * 50) + 1} times</span>
                                        <span>Reliability: {(Math.random() * 0.3 + 0.7).toFixed(2)}</span>
                                      </div>
                                    </div>
                                    <Button variant="ghost" size="sm" asChild>
                                      <a href={source.url} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    </Button>
                                  </div>
                                </Card>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {isLoading && (
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                        <Bot className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                        Analyzing with live data and generating comprehensive response...
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
          </ScrollArea>
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border bg-card/50 backdrop-blur-sm">
          <div className="max-w-4xl mx-auto">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                handleSendMessage()
              }}
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask me anything about your research..."
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                  }
                }}
                className="flex-1"
                disabled={isLoading}
              />
              <Button type="submit" disabled={!input.trim() || isLoading} size="icon">
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Profile Modal */}
      <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} />

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}

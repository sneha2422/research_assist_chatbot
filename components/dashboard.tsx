"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/hooks/use-auth"
import { ChatService, type ChatSession } from "@/lib/chat"
import {
  Brain,
  MessageSquare,
  Clock,
  TrendingUp,
  Search,
  BookOpen,
  Target,
  Calendar,
  BarChart3,
  User,
  LogOut,
  Plus,
} from "lucide-react"
import { useRouter } from "next/navigation"

export function Dashboard() {
  const { user, signOut } = useAuth()
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [stats, setStats] = useState({
    totalChats: 0,
    totalMessages: 0,
    avgMessagesPerChat: 0,
    recentActivity: 0,
  })
  const router = useRouter()
  const chatService = ChatService.getInstance()

  useEffect(() => {
    const existingSessions = chatService.getSessions()
    setSessions(existingSessions)

    // Calculate stats
    const totalChats = existingSessions.length
    const totalMessages = existingSessions.reduce((acc, session) => acc + session.messages.length, 0)
    const avgMessagesPerChat = totalChats > 0 ? Math.round(totalMessages / totalChats) : 0

    // Recent activity (sessions in last 7 days)
    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    const recentActivity = existingSessions.filter((session) => session.updatedAt > weekAgo).length

    setStats({
      totalChats,
      totalMessages,
      avgMessagesPerChat,
      recentActivity,
    })
  }, [])

  const handleNewChat = () => {
    router.push("/chat")
  }

  const handleViewChat = (sessionId: string) => {
    router.push(`/chat?session=${sessionId}`)
  }

  const getTimeAgo = (date: Date) => {
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))

    if (diffInHours < 1) return "Just now"
    if (diffInHours < 24) return `${diffInHours}h ago`
    if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d ago`
    return `${Math.floor(diffInHours / 168)}w ago`
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">Research Dashboard</h1>
                <p className="text-muted-foreground">Track your research progress and insights</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={handleNewChat} className="gap-2">
                <Plus className="h-4 w-4" />
                New Research
              </Button>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-4 w-4 text-primary" />
                </div>
                <div className="text-sm">
                  <div className="font-medium">{user?.name}</div>
                </div>
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Research Chats</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalChats}</div>
              <p className="text-xs text-muted-foreground">Research conversations started</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Messages</CardTitle>
              <Search className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalMessages}</div>
              <p className="text-xs text-muted-foreground">Questions asked and answered</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Depth</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgMessagesPerChat}</div>
              <p className="text-xs text-muted-foreground">Messages per research session</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.recentActivity}</div>
              <p className="text-xs text-muted-foreground">Chats in the last 7 days</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Research Sessions */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Recent Research Sessions
                </CardTitle>
                <CardDescription>Your latest research conversations and topics</CardDescription>
              </CardHeader>
              <CardContent>
                {sessions.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="p-4 rounded-2xl bg-muted/30 w-fit mx-auto mb-4">
                      <MessageSquare className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-semibold mb-2">No research sessions yet</h3>
                    <p className="text-muted-foreground mb-4">Start your first research conversation to see it here</p>
                    <Button onClick={handleNewChat}>Start Researching</Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sessions.slice(0, 5).map((session) => (
                      <div
                        key={session.id}
                        className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex-1">
                          <h4 className="font-medium text-sm mb-1">{session.title}</h4>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {session.messages.length} messages
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {getTimeAgo(session.updatedAt)}
                            </div>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleViewChat(session.id)}>
                          Continue
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Research Insights */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Research Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Research Depth</span>
                    <span>{Math.min(stats.avgMessagesPerChat * 10, 100)}%</span>
                  </div>
                  <Progress value={Math.min(stats.avgMessagesPerChat * 10, 100)} />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Weekly Activity</span>
                    <span>{Math.min(stats.recentActivity * 20, 100)}%</span>
                  </div>
                  <Progress value={Math.min(stats.recentActivity * 20, 100)} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button onClick={handleNewChat} className="w-full justify-start gap-2">
                  <Plus className="h-4 w-4" />
                  Start New Research
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2 bg-transparent"
                  onClick={() => router.push("/chat")}
                >
                  <MessageSquare className="h-4 w-4" />
                  View All Chats
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Research Tips</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-2">
                    <Badge variant="secondary" className="mt-0.5">
                      Tip
                    </Badge>
                    <p className="text-muted-foreground">
                      Ask follow-up questions to get deeper insights on your research topics.
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Badge variant="secondary" className="mt-0.5">
                      Tip
                    </Badge>
                    <p className="text-muted-foreground">
                      Use specific keywords to get more targeted research results.
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Badge variant="secondary" className="mt-0.5">
                      Tip
                    </Badge>
                    <p className="text-muted-foreground">
                      Check the sources provided for additional reading and verification.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

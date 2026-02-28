'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Home, List, Sparkles, Settings, Send, Bot, Menu, MessageSquare, X, Loader2, ChevronRight, Star, Plus, ImageIcon } from 'lucide-react'

import DashboardSection from './sections/DashboardSection'
import WatchlistSection from './sections/WatchlistSection'
import SuggestionsSection from './sections/SuggestionsSection'
import SettingsSection from './sections/SettingsSection'

const AGENT_ID = '69a27b44cc44e0dcaf39e8ac'

interface AnimeEntry {
  id: string
  title: string
  totalEpisodes: number
  currentEpisode: number
  status: 'watching' | 'planned' | 'completed' | 'dropped'
  genres: string[]
  rating: number
  notes: string
  dateAdded: string
  coverColor: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  suggestions?: ChatAnimeSuggestion[]
  actionType?: string
  timestamp: string
}

interface AnimeSuggestion {
  title: string
  episodes: string
  rating: string
  genres: string
  synopsis: string
  status: string
}

interface ChatAnimeSuggestion extends AnimeSuggestion {
  imageUrl?: string
}

// Shared session-level cache for anime images
const chatImageCache = new Map<string, string | null>()

async function fetchAnimeImageForChat(title: string): Promise<string | null> {
  const cacheKey = title.toLowerCase().trim()
  if (chatImageCache.has(cacheKey)) return chatImageCache.get(cacheKey) || null

  try {
    const cleanTitle = title.replace(/[^\w\s]/g, ' ').trim()
    const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(cleanTitle)}&limit=1&sfw=true`)
    if (!res.ok) { chatImageCache.set(cacheKey, null); return null }
    const data = await res.json()
    const anime = data?.data?.[0]
    const url = anime?.images?.jpg?.image_url || null
    chatImageCache.set(cacheKey, url)
    return url
  } catch (_e) {
    chatImageCache.set(cacheKey, null)
    return null
  }
}

async function enrichChatSuggestions(suggestions: AnimeSuggestion[]): Promise<ChatAnimeSuggestion[]> {
  const results: ChatAnimeSuggestion[] = suggestions.map(s => ({ ...s }))
  // Fetch in parallel batches of 3 for speed
  const BATCH = 3
  for (let start = 0; start < results.length; start += BATCH) {
    const batch = results.slice(start, start + BATCH)
    await Promise.allSettled(
      batch.map((sug, i) =>
        fetchAnimeImageForChat(sug.title).then(url => {
          if (url) results[start + i].imageUrl = url
        })
      )
    )
    if (start + BATCH < results.length) {
      await new Promise(r => setTimeout(r, 350))
    }
  }
  return results
}

interface Activity {
  id: string
  text: string
  icon: string
  timestamp: string
}

interface Preferences {
  preferredGenres: string[]
  remindersEnabled: boolean
  reminderFrequency: string
}

const PASTEL_COLORS = ['#6272a4', '#8be9fd', '#50fa7b', '#ffb86c', '#ff79c6', '#bd93f9', '#f1fa8c', '#ff5555']

const SAMPLE_WATCHLIST: AnimeEntry[] = [
  { id: '1', title: 'Attack on Titan', totalEpisodes: 87, currentEpisode: 45, status: 'watching', genres: ['Action', 'Drama', 'Fantasy'], rating: 9, notes: 'Amazing plot twists', dateAdded: '2024-01-15', coverColor: '#ff5555' },
  { id: '2', title: 'Steins;Gate', totalEpisodes: 24, currentEpisode: 24, status: 'completed', genres: ['Sci-Fi', 'Thriller'], rating: 10, notes: 'Masterpiece', dateAdded: '2024-02-10', coverColor: '#bd93f9' },
  { id: '3', title: 'Vinland Saga', totalEpisodes: 48, currentEpisode: 0, status: 'planned', genres: ['Action', 'Drama'], rating: 8, notes: '', dateAdded: '2024-03-05', coverColor: '#50fa7b' },
  { id: '4', title: 'Jujutsu Kaisen', totalEpisodes: 47, currentEpisode: 30, status: 'watching', genres: ['Action', 'Fantasy'], rating: 8, notes: 'Great fights', dateAdded: '2024-01-20', coverColor: '#8be9fd' },
  { id: '5', title: 'Spy x Family', totalEpisodes: 37, currentEpisode: 12, status: 'watching', genres: ['Comedy', 'Action'], rating: 8, notes: 'Wholesome', dateAdded: '2024-04-01', coverColor: '#ff79c6' },
]

const SAMPLE_ACTIVITIES: Activity[] = [
  { id: 'a1', text: 'Added Vinland Saga to Planned', icon: 'add', timestamp: '2 hours ago' },
  { id: 'a2', text: 'Watched Episode 30 of Jujutsu Kaisen', icon: 'watch', timestamp: '5 hours ago' },
  { id: 'a3', text: 'Completed Steins;Gate', icon: 'complete', timestamp: '1 day ago' },
  { id: 'a4', text: 'Added Spy x Family to Watching', icon: 'add', timestamp: '2 days ago' },
  { id: 'a5', text: 'Watched Episode 45 of Attack on Titan', icon: 'watch', timestamp: '3 days ago' },
]

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-xs mt-2 mb-0.5">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-sm mt-2 mb-0.5">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-base mt-2 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-3 list-disc text-xs">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-3 list-decimal text-xs">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-0.5" />
        return <p key={i} className="text-xs">{formatInline(line)}</p>
      })}
    </div>
  )
}

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'watchlist', label: 'Watchlist', icon: List },
  { key: 'suggestions', label: 'Discover', icon: Sparkles },
  { key: 'settings', label: 'Settings', icon: Settings },
] as const

export default function Page() {
  const [activeSection, setActiveSection] = useState<'dashboard' | 'watchlist' | 'suggestions' | 'settings'>('dashboard')
  const [watchlist, setWatchlist] = useState<AnimeEntry[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [preferences, setPreferences] = useState<Preferences>({ preferredGenres: [], remindersEnabled: false, reminderFrequency: 'weekly' })
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
    try {
      const savedWl = localStorage.getItem('anitrack-watchlist')
      const savedAct = localStorage.getItem('anitrack-activities')
      const savedPrefs = localStorage.getItem('anitrack-preferences')
      if (savedWl) setWatchlist(JSON.parse(savedWl))
      if (savedAct) setActivities(JSON.parse(savedAct))
      if (savedPrefs) setPreferences(JSON.parse(savedPrefs))
    } catch (_e) { /* ignore */ }
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('anitrack-watchlist', JSON.stringify(watchlist))
    } catch (_e) { /* ignore */ }
  }, [watchlist, mounted])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('anitrack-activities', JSON.stringify(activities))
    } catch (_e) { /* ignore */ }
  }, [activities, mounted])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem('anitrack-preferences', JSON.stringify(preferences))
    } catch (_e) { /* ignore */ }
  }, [preferences, mounted])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const displayWatchlist = sampleMode && watchlist.length === 0 ? SAMPLE_WATCHLIST : watchlist
  const displayActivities = sampleMode && activities.length === 0 ? SAMPLE_ACTIVITIES : activities

  const addActivity = (text: string, icon: string) => {
    const newAct: Activity = { id: Date.now().toString(), text, icon, timestamp: 'Just now' }
    setActivities(prev => [newAct, ...prev].slice(0, 50))
  }

  const handleUpdateProgress = (id: string) => {
    setWatchlist(prev => prev.map(a => {
      if (a.id !== id) return a
      if (a.currentEpisode >= a.totalEpisodes && a.totalEpisodes > 0) return a
      const updated = { ...a, currentEpisode: a.currentEpisode + 1 }
      if (updated.currentEpisode >= updated.totalEpisodes && updated.totalEpisodes > 0) {
        updated.status = 'completed'
        addActivity(`Completed ${a.title}`, 'complete')
      } else {
        addActivity(`Watched Episode ${updated.currentEpisode} of ${a.title}`, 'watch')
      }
      return updated
    }))
  }

  const handleAddFromSuggestion = (sug: AnimeSuggestion) => {
    const newEntry: AnimeEntry = {
      id: Date.now().toString(), title: sug.title ?? 'Unknown',
      totalEpisodes: parseInt(sug.episodes ?? '0', 10) || 0, currentEpisode: 0,
      status: 'planned', genres: (sug.genres ?? '').split(',').map(g => g.trim()).filter(Boolean),
      rating: parseFloat(sug.rating ?? '0') || 7, notes: '', dateAdded: new Date().toLocaleDateString(),
      coverColor: PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)],
    }
    setWatchlist(prev => [newEntry, ...prev])
    addActivity(`Added ${sug.title ?? 'Unknown'} to Planned`, 'add')
  }

  const handleClearData = () => {
    setWatchlist([])
    setActivities([])
    setPreferences({ preferredGenres: [], remindersEnabled: false, reminderFrequency: 'weekly' })
    setChatMessages([])
    try {
      localStorage.removeItem('anitrack-watchlist')
      localStorage.removeItem('anitrack-activities')
      localStorage.removeItem('anitrack-preferences')
    } catch (_e) { /* ignore */ }
  }

  const handleChatSend = async () => {
    if (!chatInput.trim() || chatLoading) return
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: chatInput, timestamp: 'Just now' }
    setChatMessages(prev => [...prev, userMsg])
    const message = chatInput
    setChatInput('')
    setChatLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(message, AGENT_ID)
      if (result?.success && result?.response?.status === 'success') {
        const data = result.response.result
        const sugList: AnimeSuggestion[] = Array.isArray(data?.anime_suggestions) ? data.anime_suggestions : []
        const responseText = data?.response || result?.response?.message || 'Got it!'
        const actionType = data?.action_type || 'general_chat'

        const assistantMsgId = (Date.now() + 1).toString()
        const assistantMsg: ChatMessage = {
          id: assistantMsgId, role: 'assistant', content: responseText,
          suggestions: sugList, actionType, timestamp: 'Just now',
        }
        setChatMessages(prev => [...prev, assistantMsg])

        if (sugList.length > 0) {
          const enriched = await enrichChatSuggestions(sugList.slice(0, 5))
          setChatMessages(prev => prev.map(m =>
            m.id === assistantMsgId ? { ...m, suggestions: enriched } : m
          ))
        }
      } else {
        const errMsg: ChatMessage = { id: (Date.now() + 1).toString(), role: 'assistant', content: result?.response?.message || 'Sorry, something went wrong. Please try again.', timestamp: 'Just now' }
        setChatMessages(prev => [...prev, errMsg])
      }
    } catch (_e) {
      const errMsg: ChatMessage = { id: (Date.now() + 1).toString(), role: 'assistant', content: 'Connection error. Please try again.', timestamp: 'Just now' }
      setChatMessages(prev => [...prev, errMsg])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />}
        <aside className={cn("fixed lg:static inset-y-0 left-0 z-40 w-60 flex flex-col border-r border-border transition-transform duration-300 lg:translate-x-0", sidebarOpen ? 'translate-x-0' : '-translate-x-full')} style={{ backgroundColor: 'hsl(231, 18%, 12%)' }}>
          <div className="p-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center"><Sparkles className="w-5 h-5 text-primary-foreground" /></div>
            <span className="text-lg font-bold tracking-tight text-foreground">AniTrack</span>
          </div>
          <nav className="flex-1 px-3 space-y-1">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon
              const isActive = activeSection === item.key
              return (
                <button key={item.key} onClick={() => { setActiveSection(item.key); setSidebarOpen(false) }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200", isActive ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground')}>
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
                </button>
              )
            })}
          </nav>
          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-2 px-1">
              <div className={cn("w-2 h-2 rounded-full", activeAgentId ? 'bg-accent animate-pulse' : 'bg-muted-foreground/50')} />
              <span className="text-xs text-muted-foreground">AniTrack Agent</span>
              {activeAgentId && <Badge className="ml-auto text-[9px] px-1.5 py-0 bg-accent text-accent-foreground">Active</Badge>}
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border flex items-center justify-between px-4 flex-shrink-0" style={{ backgroundColor: 'hsl(232, 16%, 18%)' }}>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}><Menu className="w-5 h-5" /></Button>
              <h2 className="text-sm font-semibold tracking-tight text-foreground capitalize hidden sm:block">{activeSection === 'suggestions' ? 'Discover' : activeSection}</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
              <Button variant={chatOpen ? 'default' : 'outline'} size="icon" className="relative" onClick={() => setChatOpen(!chatOpen)}>
                <MessageSquare className="w-4 h-4" />
                {chatMessages.length > 0 && !chatOpen && <span className="absolute -top-1 -right-1 w-4 h-4 bg-accent text-accent-foreground rounded-full text-[9px] flex items-center justify-center font-bold">{chatMessages.length > 9 ? '9+' : chatMessages.length}</span>}
              </Button>
            </div>
          </header>

          <div className="flex-1 flex overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 md:p-6">
              {activeSection === 'dashboard' && <DashboardSection watchlist={displayWatchlist} activities={displayActivities} onNavigate={setActiveSection as (s: string) => void} onUpdateProgress={handleUpdateProgress} />}
              {activeSection === 'watchlist' && <WatchlistSection watchlist={displayWatchlist} setWatchlist={setWatchlist} onUpdateProgress={handleUpdateProgress} onAddActivity={addActivity} />}
              {activeSection === 'suggestions' && <SuggestionsSection onAddToWatchlist={handleAddFromSuggestion} agentId={AGENT_ID} setActiveAgentId={setActiveAgentId} />}
              {activeSection === 'settings' && <SettingsSection preferences={preferences} setPreferences={setPreferences} watchlist={displayWatchlist} onClearData={handleClearData} />}
            </div>

            {chatOpen && (
              <div className="w-80 border-l border-border flex-col flex-shrink-0 hidden md:flex" style={{ backgroundColor: 'hsl(232, 16%, 16%)' }}>
                <div className="h-12 px-4 flex items-center justify-between border-b border-border flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold tracking-tight">AniTrack AI</span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setChatOpen(false)}><X className="w-3.5 h-3.5" /></Button>
                </div>
                <ScrollArea className="flex-1 p-3">
                  <div className="space-y-3">
                    {chatMessages.length === 0 && (
                      <div className="text-center py-10 text-muted-foreground">
                        <Bot className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-xs">Ask me anything about anime!</p>
                        <p className="text-[10px] mt-1 opacity-60">Get recommendations, track progress, or chat</p>
                      </div>
                    )}
                    {chatMessages.map(msg => (
                      <div key={msg.id} className={cn("flex", msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                        <div className={cn("max-w-[90%] rounded-xl px-3 py-2", msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                          {msg.role === 'assistant' ? renderMarkdown(msg.content) : <p className="text-xs">{msg.content}</p>}
                          {Array.isArray(msg.suggestions) && msg.suggestions.length > 0 && (
                            <div className="mt-2 space-y-2">
                              {msg.suggestions.slice(0, 5).map((sug, idx) => (
                                <div key={idx} className="bg-background/50 rounded-lg overflow-hidden">
                                  <div className="flex gap-2">
                                    {sug.imageUrl ? (
                                      <img src={sug.imageUrl} alt={sug.title} className="w-14 h-20 object-cover rounded-l-lg flex-shrink-0" loading="lazy" />
                                    ) : (
                                      <div className="w-14 h-20 bg-muted/60 rounded-l-lg flex items-center justify-center flex-shrink-0">
                                        <ImageIcon className="w-5 h-5 text-muted-foreground/40" />
                                      </div>
                                    )}
                                    <div className="p-2 flex-1 min-w-0 space-y-1">
                                      <p className="text-xs font-semibold truncate">{sug.title ?? 'Unknown'}</p>
                                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                        {sug.rating && <span className="flex items-center gap-0.5"><Star className="w-2.5 h-2.5 fill-yellow-400 text-yellow-400" />{sug.rating}</span>}
                                        {sug.episodes && <span>{sug.episodes} eps</span>}
                                      </div>
                                      <Button size="sm" variant="outline" className="w-full h-5 text-[9px] gap-1" onClick={() => handleAddFromSuggestion(sug)}>
                                        <Plus className="w-2.5 h-2.5" /> Add
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="flex justify-start">
                        <div className="bg-muted rounded-xl px-3 py-2 flex items-center gap-2">
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                          <span className="text-xs text-muted-foreground">Thinking...</span>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </ScrollArea>
                <div className="p-3 border-t border-border flex-shrink-0">
                  <div className="flex gap-2">
                    <Input placeholder="Ask about anime..." value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleChatSend() }} className="text-xs h-8" />
                    <Button size="icon" className="h-8 w-8 flex-shrink-0" onClick={handleChatSend} disabled={chatLoading || !chatInput.trim()}>
                      {chatLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {!chatOpen && (
          <Button onClick={() => setChatOpen(true)} className="fixed bottom-5 right-5 w-12 h-12 rounded-full shadow-xl z-20 md:hidden p-0" aria-label="Open chat">
            <MessageSquare className="w-5 h-5" />
          </Button>
        )}
      </div>
    </ErrorBoundary>
  )
}

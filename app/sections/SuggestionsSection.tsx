'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { callAIAgent } from '@/lib/aiAgent'
import { Send, Star, Sparkles, Plus, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'

interface AnimeSuggestion {
  title: string
  episodes: string
  rating: string
  genres: string
  synopsis: string
  status: string
}

interface SuggestionsSectionProps {
  onAddToWatchlist: (suggestion: AnimeSuggestion) => void
  agentId: string
  setActiveAgentId: (id: string | null) => void
}

const ALL_GENRES = ['Action', 'Romance', 'Thriller', 'Isekai', 'Slice of Life', 'Sci-Fi', 'Horror', 'Comedy', 'Drama', 'Sports', 'Fantasy', 'Mystery']

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

export default function SuggestionsSection({ onAddToWatchlist, agentId, setActiveAgentId }: SuggestionsSectionProps) {
  const [selectedGenres, setSelectedGenres] = useState<string[]>([])
  const [chatInput, setChatInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<AnimeSuggestion[]>([])
  const [responseText, setResponseText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [expandedSynopsis, setExpandedSynopsis] = useState<Record<string, boolean>>({})

  const toggleGenre = (genre: string) => {
    setSelectedGenres(prev => prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre])
  }

  const handleSend = async (message: string) => {
    if (!message.trim() || loading) return
    setLoading(true)
    setError(null)
    setSuggestions([])
    setResponseText('')
    setActiveAgentId(agentId)

    try {
      const result = await callAIAgent(message, agentId)
      if (result?.success && result?.response?.status === 'success') {
        const data = result.response.result
        const sugList = Array.isArray(data?.anime_suggestions) ? data.anime_suggestions : []
        setSuggestions(sugList)
        setResponseText(data?.response || result?.response?.message || '')
      } else {
        setError(result?.response?.message || 'Failed to get suggestions. Please try again.')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleQuickSuggest = () => {
    const genreText = selectedGenres.length > 0 ? ` in the genres: ${selectedGenres.join(', ')}` : ''
    handleSend(`Suggest me some popular and highly rated anime${genreText}. Include a mix of classics and recent releases.`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Discover Anime</h1>
        <p className="text-muted-foreground text-sm mt-1">Get AI-powered recommendations</p>
      </div>

      <Card className="shadow-xl border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground">Filter by Genre</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map(genre => (
              <Badge key={genre} className={`cursor-pointer transition-all duration-200 select-none ${selectedGenres.includes(genre) ? 'bg-primary text-primary-foreground shadow-lg' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`} onClick={() => toggleGenre(genre)}>
                {genre}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Input placeholder="Ask for anime suggestions... e.g. 'something like Steins;Gate'" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { handleSend(chatInput); setChatInput('') } }} />
        </div>
        <Button onClick={() => { handleSend(chatInput); setChatInput('') }} disabled={loading || !chatInput.trim()} className="gap-1.5">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send
        </Button>
      </div>

      <Button onClick={handleQuickSuggest} disabled={loading} variant="outline" className="w-full gap-2 border-primary/30 text-primary hover:bg-primary/10">
        <Sparkles className="w-4 h-4" />
        {loading ? 'Getting suggestions...' : 'Get AI Suggestions'}
        {selectedGenres.length > 0 && <Badge variant="outline" className="ml-1 text-[10px]">{selectedGenres.length} genres</Badge>}
      </Button>

      {error && (
        <Card className="border-destructive/50 shadow-lg">
          <CardContent className="p-4 text-destructive text-sm">{error}</CardContent>
        </Card>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i} className="shadow-lg border-border">
              <CardContent className="p-5 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {responseText && !loading && (
        <Card className="shadow-lg border-border">
          <CardContent className="p-5 text-foreground">
            {renderMarkdown(responseText)}
          </CardContent>
        </Card>
      )}

      {suggestions.length > 0 && !loading && (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-foreground tracking-tight">Recommendations ({suggestions.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions.map((sug, idx) => {
              const isExpanded = expandedSynopsis[sug.title ?? idx] ?? false
              return (
                <Card key={`${sug.title ?? ''}-${idx}`} className="shadow-xl border-border hover:shadow-2xl transition-all duration-300 group">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-foreground leading-tight">{sug.title ?? 'Unknown Title'}</h4>
                      {sug.status && <Badge variant="outline" className="text-[10px] flex-shrink-0 whitespace-nowrap">{sug.status}</Badge>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {sug.rating && <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />{sug.rating}</span>}
                      {sug.episodes && <span>{sug.episodes} episodes</span>}
                    </div>
                    {sug.genres && (
                      <div className="flex flex-wrap gap-1">
                        {sug.genres.split(',').map(g => g.trim()).filter(Boolean).slice(0, 4).map(g => <Badge key={g} variant="outline" className="text-[10px] px-1.5 py-0">{g}</Badge>)}
                      </div>
                    )}
                    {sug.synopsis && (
                      <div>
                        <p className={`text-sm text-muted-foreground ${isExpanded ? '' : 'line-clamp-3'}`}>{sug.synopsis}</p>
                        {sug.synopsis.length > 150 && (
                          <Button variant="ghost" size="sm" className="text-xs text-primary p-0 h-auto mt-1" onClick={() => setExpandedSynopsis(prev => ({ ...prev, [sug.title ?? idx]: !isExpanded }))}>
                            {isExpanded ? <><ChevronUp className="w-3 h-3 mr-1" />Less</> : <><ChevronDown className="w-3 h-3 mr-1" />More</>}
                          </Button>
                        )}
                      </div>
                    )}
                    <Button size="sm" className="w-full gap-1.5 mt-2" onClick={() => onAddToWatchlist(sug)}>
                      <Plus className="w-3.5 h-3.5" /> Add to Watchlist
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {!loading && !responseText && suggestions.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium mb-1">Ready to discover?</p>
          <p className="text-sm">Select genres or ask for recommendations above</p>
        </div>
      )}
    </div>
  )
}

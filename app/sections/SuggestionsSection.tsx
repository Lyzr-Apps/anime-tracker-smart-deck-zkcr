'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import {
  Send, Star, Sparkles, Plus, ChevronDown, ChevronUp,
  Loader2, Search, ImageIcon, RefreshCw, TrendingUp, Bookmark
} from 'lucide-react'

interface AnimeSuggestion {
  title: string
  episodes: string
  rating: string
  genres: string
  synopsis: string
  status: string
}

interface EnrichedSuggestion extends AnimeSuggestion {
  imageUrl?: string
  score?: number
  fetchedImage: boolean
}

interface SuggestionsSectionProps {
  onAddToWatchlist: (suggestion: AnimeSuggestion) => void
  agentId: string
  setActiveAgentId: (id: string | null) => void
}

const ALL_GENRES = ['Action', 'Romance', 'Thriller', 'Isekai', 'Slice of Life', 'Sci-Fi', 'Horror', 'Comedy', 'Drama', 'Sports', 'Fantasy', 'Mystery']

const GRADIENT_COLORS = [
  'from-purple-600/40 to-indigo-900/60',
  'from-pink-600/40 to-rose-900/60',
  'from-cyan-600/40 to-blue-900/60',
  'from-emerald-600/40 to-green-900/60',
  'from-amber-600/40 to-orange-900/60',
  'from-violet-600/40 to-purple-900/60',
  'from-teal-600/40 to-cyan-900/60',
  'from-red-600/40 to-rose-900/60',
]

// Session-level image cache to avoid refetching
const imageCache = new Map<string, { imageUrl: string; score: number } | null>()

async function fetchAnimeImage(title: string): Promise<{ imageUrl: string; score: number } | null> {
  const cacheKey = title.toLowerCase().trim()
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey) || null

  try {
    const cleanTitle = title.replace(/[^\w\s]/g, ' ').trim()
    const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(cleanTitle)}&limit=1&sfw=true`)
    if (!res.ok) {
      imageCache.set(cacheKey, null)
      return null
    }
    const data = await res.json()
    const anime = data?.data?.[0]
    if (!anime) {
      imageCache.set(cacheKey, null)
      return null
    }
    const result = {
      imageUrl: anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url || '',
      score: anime.score || 0,
    }
    imageCache.set(cacheKey, result)
    return result
  } catch (_e) {
    imageCache.set(cacheKey, null)
    return null
  }
}

// Fetch images in parallel batches of 3, update each card as it loads
async function fetchImagesProgressively(
  suggestions: AnimeSuggestion[],
  onUpdate: (index: number, data: { imageUrl: string; score: number } | null) => void
): Promise<void> {
  const BATCH_SIZE = 3
  for (let batchStart = 0; batchStart < suggestions.length; batchStart += BATCH_SIZE) {
    const batch = suggestions.slice(batchStart, batchStart + BATCH_SIZE)
    const promises = batch.map((sug, i) =>
      fetchAnimeImage(sug.title).then(data => {
        onUpdate(batchStart + i, data)
      })
    )
    await Promise.allSettled(promises)
    // Small delay between batches to respect Jikan rate limit
    if (batchStart + BATCH_SIZE < suggestions.length) {
      await new Promise(r => setTimeout(r, 350))
    }
  }
}

export default function SuggestionsSection({ onAddToWatchlist, agentId, setActiveAgentId }: SuggestionsSectionProps) {
  const [selectedGenres, setSelectedGenres] = useState<string[]>([])
  const [chatInput, setChatInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<EnrichedSuggestion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [expandedSynopsis, setExpandedSynopsis] = useState<Record<string, boolean>>({})
  const [addedTitles, setAddedTitles] = useState<Set<string>>(new Set())
  const [imagesLoading, setImagesLoading] = useState(false)
  const hasAutoLoaded = useRef(false)
  const loadingRef = useRef(false)
  const fetchAbort = useRef(0) // generation counter to cancel stale fetches

  const toggleGenre = (genre: string) => {
    setSelectedGenres(prev => prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre])
  }

  const handleSend = async (message: string) => {
    if (!message.trim() || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError(null)
    setSuggestions([])
    setExpandedSynopsis({})
    setActiveAgentId(agentId)

    // Increment generation to cancel any in-flight image fetches
    const currentGen = ++fetchAbort.current

    try {
      const result = await callAIAgent(message, agentId)

      // If a newer request has started, discard this result
      if (currentGen !== fetchAbort.current) return

      if (result?.success && result?.response?.status === 'success') {
        const data = result.response.result
        const sugList: AnimeSuggestion[] = Array.isArray(data?.anime_suggestions) ? data.anime_suggestions : []

        if (sugList.length > 0) {
          // Show cards immediately with AI data (no images yet)
          const initial: EnrichedSuggestion[] = sugList.map(s => ({ ...s, fetchedImage: false }))
          setSuggestions(initial)
          setLoading(false)
          loadingRef.current = false

          // Then progressively load images — each card updates as its image arrives
          setImagesLoading(true)
          await fetchImagesProgressively(sugList, (index, imgData) => {
            if (currentGen !== fetchAbort.current) return // cancelled
            setSuggestions(prev => prev.map((s, i) => {
              if (i !== index) return s
              return {
                ...s,
                imageUrl: imgData?.imageUrl || undefined,
                score: imgData?.score || undefined,
                fetchedImage: true,
              }
            }))
          })
          if (currentGen === fetchAbort.current) {
            setImagesLoading(false)
          }
        } else {
          const responseText = data?.response || result?.response?.message || ''
          if (responseText) {
            setSuggestions([{
              title: 'AI Response',
              episodes: '',
              rating: '',
              genres: '',
              synopsis: responseText,
              status: '',
              fetchedImage: true,
            }])
          }
          setLoading(false)
          loadingRef.current = false
        }
      } else {
        setError(result?.response?.message || 'Failed to get suggestions. Please try again.')
        setLoading(false)
        loadingRef.current = false
      }
    } catch (_e) {
      if (currentGen === fetchAbort.current) {
        setError('Something went wrong. Please try again.')
        setLoading(false)
        loadingRef.current = false
      }
    } finally {
      if (currentGen === fetchAbort.current) {
        setActiveAgentId(null)
      }
    }
  }

  useEffect(() => {
    if (!hasAutoLoaded.current) {
      hasAutoLoaded.current = true
      handleSend('Suggest 6 top rated anime, mix of genres. Be concise.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleQuickSuggest = () => {
    const genreText = selectedGenres.length > 0 ? ` in genres: ${selectedGenres.join(', ')}` : ''
    handleSend(`Suggest 6 highly rated anime${genreText}. Mix of classic and recent. Be concise.`)
  }

  const handleAddToWatchlist = (sug: EnrichedSuggestion) => {
    onAddToWatchlist(sug)
    setAddedTitles(prev => new Set(prev).add(sug.title))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Discover Anime</h1>
          <p className="text-muted-foreground text-sm mt-1">AI-powered recommendations with posters</p>
        </div>
        {suggestions.length > 0 && !loading && (
          <Button variant="outline" size="sm" onClick={handleQuickSuggest} disabled={loading || imagesLoading} className="gap-1.5 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${imagesLoading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        )}
      </div>

      <Card className="shadow-xl border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4" /> Filter by Genre
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map(genre => (
              <Badge
                key={genre}
                className={`cursor-pointer transition-all duration-200 select-none text-xs px-3 py-1 ${
                  selectedGenres.includes(genre)
                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
                onClick={() => toggleGenre(genre)}
              >
                {genre}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Ask for suggestions... e.g. 'something like Steins;Gate'"
            className="pl-9"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && chatInput.trim()) { handleSend(chatInput); setChatInput('') } }}
          />
        </div>
        <Button
          onClick={() => { handleSend(chatInput); setChatInput('') }}
          disabled={loading || !chatInput.trim()}
          className="gap-1.5"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send
        </Button>
      </div>

      <Button
        onClick={handleQuickSuggest}
        disabled={loading}
        variant="outline"
        className="w-full gap-2 border-primary/30 text-primary hover:bg-primary/10"
      >
        <Sparkles className="w-4 h-4" />
        {loading ? 'Getting suggestions...' : 'Get AI Suggestions'}
        {selectedGenres.length > 0 && (
          <Badge variant="outline" className="ml-1 text-[10px]">{selectedGenres.length} genres</Badge>
        )}
      </Button>

      {error && (
        <Card className="border-destructive/50 shadow-lg">
          <CardContent className="p-4 text-destructive text-sm flex items-center gap-2">
            <span>{error}</span>
            <Button variant="ghost" size="sm" className="ml-auto text-xs" onClick={handleQuickSuggest}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="shadow-xl border-border overflow-hidden animate-pulse">
              <Skeleton className="w-full h-56" />
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <div className="flex gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-14 rounded-full" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-9 w-full rounded-xl" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {suggestions.length > 0 && !loading && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              Recommendations
              <Badge variant="outline" className="text-xs ml-1">{suggestions.filter(s => s.title !== 'AI Response').length}</Badge>
            </h3>
            {imagesLoading && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" /> Loading posters...
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {suggestions.map((sug, idx) => {
              if (sug.title === 'AI Response') {
                return (
                  <Card key="ai-response" className="shadow-xl border-border col-span-full">
                    <CardContent className="p-5 text-sm text-foreground whitespace-pre-wrap">
                      {sug.synopsis}
                    </CardContent>
                  </Card>
                )
              }

              const isExpanded = expandedSynopsis[String(sug.title || idx)] || false
              const isAdded = addedTitles.has(sug.title)
              const gradientClass = GRADIENT_COLORS[idx % GRADIENT_COLORS.length]

              return (
                <Card
                  key={`${sug.title || 'anime'}-${idx}`}
                  className="shadow-xl border-border overflow-hidden hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 group flex flex-col"
                >
                  <div className="relative w-full h-56 overflow-hidden">
                    {sug.imageUrl ? (
                      <>
                        <img
                          src={sug.imageUrl}
                          alt={sug.title || 'Anime'}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      </>
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${gradientClass} flex items-center justify-center`}>
                        {!sug.fetchedImage ? (
                          <Loader2 className="w-8 h-8 text-white/50 animate-spin" />
                        ) : (
                          <ImageIcon className="w-12 h-12 text-white/30" />
                        )}
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex gap-1.5">
                      {sug.status && (
                        <Badge className="bg-black/60 backdrop-blur-sm text-white border-0 text-[10px] px-2">
                          {sug.status}
                        </Badge>
                      )}
                    </div>

                    {(sug.rating || sug.score) && (
                      <div className="absolute top-3 right-3">
                        <div className="bg-black/60 backdrop-blur-sm rounded-lg px-2 py-1 flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          <span className="text-white text-xs font-semibold">
                            {sug.score ? sug.score.toFixed(1) : sug.rating}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-3 left-3 right-3">
                      <h4 className="font-bold text-white text-base leading-tight drop-shadow-lg line-clamp-2">
                        {sug.title || 'Unknown Title'}
                      </h4>
                      {sug.episodes && (
                        <p className="text-white/70 text-xs mt-1">{sug.episodes} episodes</p>
                      )}
                    </div>
                  </div>

                  <CardContent className="p-4 space-y-3 flex-1 flex flex-col">
                    {sug.genres && (
                      <div className="flex flex-wrap gap-1.5">
                        {sug.genres.split(',').map(g => g.trim()).filter(Boolean).slice(0, 4).map(g => (
                          <Badge key={g} variant="outline" className="text-[10px] px-2 py-0.5 border-border/60">
                            {g}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {sug.synopsis && (
                      <div className="flex-1">
                        <p className={`text-sm text-muted-foreground leading-relaxed ${isExpanded ? '' : 'line-clamp-3'}`}>
                          {sug.synopsis}
                        </p>
                        {sug.synopsis.length > 120 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs text-primary p-0 h-auto mt-1.5 hover:bg-transparent"
                            onClick={() => setExpandedSynopsis(prev => ({ ...prev, [String(sug.title || idx)]: !isExpanded }))}
                          >
                            {isExpanded ? <><ChevronUp className="w-3 h-3 mr-1" />Show less</> : <><ChevronDown className="w-3 h-3 mr-1" />Read more</>}
                          </Button>
                        )}
                      </div>
                    )}

                    <Button
                      size="sm"
                      className={`w-full gap-1.5 mt-auto ${isAdded ? 'bg-accent text-accent-foreground hover:bg-accent/90' : ''}`}
                      onClick={() => handleAddToWatchlist(sug)}
                      disabled={isAdded}
                    >
                      {isAdded ? (
                        <><Bookmark className="w-3.5 h-3.5 fill-current" /> Added to Watchlist</>
                      ) : (
                        <><Plus className="w-3.5 h-3.5" /> Add to Watchlist</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {!loading && suggestions.length === 0 && !error && (
        <div className="text-center py-16 text-muted-foreground">
          <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium mb-1">Loading recommendations...</p>
          <p className="text-sm">AI is fetching the best anime for you</p>
        </div>
      )}
    </div>
  )
}

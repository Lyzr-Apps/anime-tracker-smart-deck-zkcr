'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Eye, BookmarkCheck, List, Clock, Plus, Play, TrendingUp, Sparkles } from 'lucide-react'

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

interface Activity {
  id: string
  text: string
  icon: string
  timestamp: string
}

interface DashboardSectionProps {
  watchlist: AnimeEntry[]
  activities: Activity[]
  onNavigate: (section: string) => void
  onUpdateProgress: (id: string) => void
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card className="shadow-xl border-border">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityIcon({ iconType }: { iconType: string }) {
  switch (iconType) {
    case 'add': return <Plus className="w-4 h-4 text-accent" />
    case 'watch': return <Eye className="w-4 h-4 text-primary" />
    case 'complete': return <BookmarkCheck className="w-4 h-4 text-accent" />
    case 'drop': return <TrendingUp className="w-4 h-4 text-destructive" />
    default: return <Sparkles className="w-4 h-4 text-primary" />
  }
}

export default function DashboardSection({ watchlist, activities, onNavigate, onUpdateProgress }: DashboardSectionProps) {
  const totalAnime = watchlist.length
  const currentlyWatching = watchlist.filter(a => a.status === 'watching')
  const completed = watchlist.filter(a => a.status === 'completed')
  const planned = watchlist.filter(a => a.status === 'planned')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Your anime tracking overview</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<List className="w-5 h-5 text-foreground" />} label="Total Anime" value={totalAnime} color="bg-muted" />
        <StatCard icon={<Eye className="w-5 h-5 text-primary-foreground" />} label="Watching" value={currentlyWatching.length} color="bg-primary" />
        <StatCard icon={<BookmarkCheck className="w-5 h-5 text-accent-foreground" />} label="Completed" value={completed.length} color="bg-accent" />
        <StatCard icon={<Clock className="w-5 h-5 text-foreground" />} label="Planned" value={planned.length} color="bg-muted" />
      </div>

      <Card className="shadow-xl border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg tracking-tight">Currently Watching</CardTitle>
            {currentlyWatching.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => onNavigate('watchlist')} className="text-primary text-xs">
                View All
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {currentlyWatching.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Play className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No anime currently being watched</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => onNavigate('watchlist')}>
                Add Anime
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto flex gap-4 pb-2">
              {currentlyWatching.map((anime) => {
                const progress = anime.totalEpisodes > 0 ? (anime.currentEpisode / anime.totalEpisodes) * 100 : 0
                return (
                  <div key={anime.id} className="min-w-[200px] max-w-[220px] flex-shrink-0">
                    <Card className="border-border shadow-lg overflow-hidden">
                      <div className="aspect-video flex items-center justify-center" style={{ backgroundColor: anime.coverColor }}>
                        <Play className="w-8 h-8 text-white/70" />
                      </div>
                      <CardContent className="p-3 space-y-2">
                        <p className="font-semibold text-sm truncate text-foreground">{anime.title}</p>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{anime.currentEpisode}/{anime.totalEpisodes} eps</span>
                          <span>{Math.round(progress)}%</span>
                        </div>
                        <Progress value={progress} className="h-1.5" />
                        <Button size="sm" variant="outline" className="w-full text-xs h-7" onClick={() => onUpdateProgress(anime.id)}>
                          <Plus className="w-3 h-3 mr-1" /> Episode
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-xl border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg tracking-tight">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No recent activity</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[280px]">
              <div className="space-y-3">
                {activities.slice(0, 10).map((activity) => (
                  <div key={activity.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-muted/50 transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <ActivityIcon iconType={activity.icon} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">{activity.text}</p>
                      <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

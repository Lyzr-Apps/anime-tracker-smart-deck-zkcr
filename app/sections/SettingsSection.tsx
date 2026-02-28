'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog'
import { copyToClipboard } from '@/lib/clipboard'
import { Download, Trash2, Bot, Check, Copy } from 'lucide-react'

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

interface Preferences {
  preferredGenres: string[]
  remindersEnabled: boolean
  reminderFrequency: string
}

interface SettingsSectionProps {
  preferences: Preferences
  setPreferences: React.Dispatch<React.SetStateAction<Preferences>>
  watchlist: AnimeEntry[]
  onClearData: () => void
}

const ALL_GENRES = ['Action', 'Romance', 'Thriller', 'Isekai', 'Slice of Life', 'Sci-Fi', 'Horror', 'Comedy', 'Drama', 'Sports', 'Fantasy', 'Mystery']

export default function SettingsSection({ preferences, setPreferences, watchlist, onClearData }: SettingsSectionProps) {
  const [copied, setCopied] = useState(false)

  const toggleGenre = (genre: string) => {
    setPreferences(prev => ({
      ...prev,
      preferredGenres: prev.preferredGenres.includes(genre)
        ? prev.preferredGenres.filter(g => g !== genre)
        : [...prev.preferredGenres, genre]
    }))
  }

  const handleExport = async () => {
    const lines = ['AniTrack - Watchlist Export', '========================', '']
    const statuses = ['watching', 'planned', 'completed', 'dropped'] as const
    statuses.forEach(status => {
      const items = watchlist.filter(a => a.status === status)
      if (items.length > 0) {
        lines.push(`${status.toUpperCase()} (${items.length})`)
        lines.push('-'.repeat(30))
        items.forEach(a => {
          lines.push(`  ${a.title} - ${a.currentEpisode}/${a.totalEpisodes} eps - Rating: ${a.rating}/10`)
          if (a.genres.length > 0) lines.push(`    Genres: ${a.genres.join(', ')}`)
          if (a.notes) lines.push(`    Notes: ${a.notes}`)
        })
        lines.push('')
      }
    })
    lines.push(`Total: ${watchlist.length} anime`)
    const success = await copyToClipboard(lines.join('\n'))
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Customize your AniTrack experience</p>
      </div>

      <Card className="shadow-xl border-border">
        <CardHeader>
          <CardTitle className="text-lg">Preferred Genres</CardTitle>
          <CardDescription>Select genres you enjoy most. Used for better AI recommendations.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map(genre => (
              <Badge key={genre} className={`cursor-pointer transition-all duration-200 select-none ${preferences.preferredGenres.includes(genre) ? 'bg-primary text-primary-foreground shadow-lg' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`} onClick={() => toggleGenre(genre)}>
                {genre}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-xl border-border">
        <CardHeader>
          <CardTitle className="text-lg">Reminders</CardTitle>
          <CardDescription>Get notified about new episodes and unwatched anime.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="reminders" className="text-sm">Enable Reminders</Label>
            <Switch id="reminders" checked={preferences.remindersEnabled} onCheckedChange={(checked) => setPreferences(prev => ({ ...prev, remindersEnabled: checked }))} />
          </div>
          {preferences.remindersEnabled && (
            <div className="flex items-center justify-between">
              <Label className="text-sm">Frequency</Label>
              <Select value={preferences.reminderFrequency} onValueChange={(val) => setPreferences(prev => ({ ...prev, reminderFrequency: val }))}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Bi-weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-xl border-border">
        <CardHeader>
          <CardTitle className="text-lg">Export Data</CardTitle>
          <CardDescription>Copy your watchlist summary to clipboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleExport} variant="outline" className="gap-2">
            {copied ? <><Check className="w-4 h-4 text-accent" /> Copied!</> : <><Copy className="w-4 h-4" /> Export to Clipboard</>}
          </Button>
        </CardContent>
      </Card>

      <Card className="shadow-xl border-border border-destructive/30">
        <CardHeader>
          <CardTitle className="text-lg text-destructive">Danger Zone</CardTitle>
          <CardDescription>Permanently delete all your data. This cannot be undone.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="gap-2"><Trash2 className="w-4 h-4" /> Clear All Data</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>This will permanently delete your entire watchlist ({watchlist.length} anime), all preferences, and activity history. This action cannot be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onClearData} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Yes, Clear Everything</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      <Separator />

      <Card className="shadow-xl border-border">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Bot className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">AniTrack</p>
              <p className="text-xs text-muted-foreground">AI-powered anime watchlist manager. Powered by Perplexity sonar-pro for intelligent recommendations and web search.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

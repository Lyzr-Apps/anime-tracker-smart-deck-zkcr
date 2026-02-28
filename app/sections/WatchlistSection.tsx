'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, Plus, Star, Play, Trash2, Edit, ChevronDown } from 'lucide-react'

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

interface WatchlistSectionProps {
  watchlist: AnimeEntry[]
  setWatchlist: React.Dispatch<React.SetStateAction<AnimeEntry[]>>
  onUpdateProgress: (id: string) => void
  onAddActivity: (text: string, icon: string) => void
}

const STATUS_COLORS: Record<string, string> = {
  watching: 'bg-primary text-primary-foreground',
  planned: 'bg-accent text-accent-foreground',
  completed: 'bg-muted text-muted-foreground',
  dropped: 'bg-destructive text-destructive-foreground',
}

const PASTEL_COLORS = ['#6272a4', '#8be9fd', '#50fa7b', '#ffb86c', '#ff79c6', '#bd93f9', '#f1fa8c', '#ff5555']

function getRandomColor() {
  return PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)]
}

export default function WatchlistSection({ watchlist, setWatchlist, onUpdateProgress, onAddActivity }: WatchlistSectionProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('dateAdded')
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    title: '', totalEpisodes: '', currentEpisode: '0', status: 'planned' as AnimeEntry['status'],
    genres: '', notes: '', rating: '7',
  })

  const resetForm = () => {
    setFormData({ title: '', totalEpisodes: '', currentEpisode: '0', status: 'planned', genres: '', notes: '', rating: '7' })
    setEditId(null)
  }

  const openEditDialog = (anime: AnimeEntry) => {
    setFormData({
      title: anime.title, totalEpisodes: String(anime.totalEpisodes), currentEpisode: String(anime.currentEpisode),
      status: anime.status, genres: anime.genres.join(', '), notes: anime.notes, rating: String(anime.rating),
    })
    setEditId(anime.id)
    setAddDialogOpen(true)
  }

  const handleSave = () => {
    if (!formData.title.trim()) return
    const genres = formData.genres.split(',').map(g => g.trim()).filter(Boolean)
    if (editId) {
      setWatchlist(prev => prev.map(a => a.id === editId ? {
        ...a, title: formData.title, totalEpisodes: Number(formData.totalEpisodes) || 0,
        currentEpisode: Number(formData.currentEpisode) || 0, status: formData.status,
        genres, notes: formData.notes, rating: Number(formData.rating) || 7,
      } : a))
      onAddActivity(`Updated ${formData.title}`, 'add')
    } else {
      const newEntry: AnimeEntry = {
        id: Date.now().toString(), title: formData.title,
        totalEpisodes: Number(formData.totalEpisodes) || 0, currentEpisode: Number(formData.currentEpisode) || 0,
        status: formData.status, genres, rating: Number(formData.rating) || 7, notes: formData.notes,
        dateAdded: new Date().toLocaleDateString(), coverColor: getRandomColor(),
      }
      setWatchlist(prev => [newEntry, ...prev])
      onAddActivity(`Added ${formData.title} to ${formData.status}`, 'add')
    }
    resetForm()
    setAddDialogOpen(false)
  }

  const handleRemove = (anime: AnimeEntry) => {
    setWatchlist(prev => prev.filter(a => a.id !== anime.id))
    onAddActivity(`Removed ${anime.title}`, 'drop')
  }

  const handleStatusChange = (id: string, newStatus: AnimeEntry['status']) => {
    setWatchlist(prev => prev.map(a => {
      if (a.id !== id) return a
      const updated = { ...a, status: newStatus }
      if (newStatus === 'completed') updated.currentEpisode = a.totalEpisodes
      return updated
    }))
    const anime = watchlist.find(a => a.id === id)
    if (anime) onAddActivity(`Moved ${anime.title} to ${newStatus}`, newStatus === 'completed' ? 'complete' : 'add')
  }

  const filteredList = useMemo(() => {
    let list = [...watchlist]
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      list = list.filter(a => a.title.toLowerCase().includes(q) || a.genres.some(g => g.toLowerCase().includes(q)))
    }
    list.sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title)
      if (sortBy === 'rating') return b.rating - a.rating
      if (sortBy === 'progress') return (b.totalEpisodes > 0 ? b.currentEpisode / b.totalEpisodes : 0) - (a.totalEpisodes > 0 ? a.currentEpisode / a.totalEpisodes : 0)
      return 0
    })
    return list
  }, [watchlist, searchQuery, sortBy])

  const getByStatus = (status: string) => status === 'all' ? filteredList : filteredList.filter(a => a.status === status)

  function AnimeCard({ anime }: { anime: AnimeEntry }) {
    const progress = anime.totalEpisodes > 0 ? (anime.currentEpisode / anime.totalEpisodes) * 100 : 0
    return (
      <Card className="shadow-lg border-border overflow-hidden group hover:shadow-xl transition-all duration-300">
        <div className="aspect-video flex items-center justify-center relative" style={{ backgroundColor: anime.coverColor }}>
          <Play className="w-10 h-10 text-white/50" />
          <Badge className={`absolute top-2 right-2 text-xs ${STATUS_COLORS[anime.status] ?? 'bg-muted'}`}>{anime.status}</Badge>
        </div>
        <CardContent className="p-4 space-y-3">
          <p className="font-semibold text-foreground truncate">{anime.title}</p>
          <div className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
            <span className="text-xs text-muted-foreground">{anime.rating}/10</span>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{anime.currentEpisode}/{anime.totalEpisodes} episodes</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-1.5" />
          {anime.genres.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {anime.genres.slice(0, 3).map(g => <Badge key={g} variant="outline" className="text-[10px] px-1.5 py-0">{g}</Badge>)}
            </div>
          )}
          <div className="flex items-center gap-1.5 pt-1">
            <Button size="sm" variant="outline" className="flex-1 text-xs h-7" onClick={() => onUpdateProgress(anime.id)}>
              <Plus className="w-3 h-3 mr-1" /> Ep
            </Button>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEditDialog(anime)}>
              <Edit className="w-3 h-3" />
            </Button>
            <Select onValueChange={(val) => handleStatusChange(anime.id, val as AnimeEntry['status'])}>
              <SelectTrigger className="h-7 w-7 p-0 border-0 [&>svg]:hidden">
                <ChevronDown className="w-3 h-3" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="watching">Watching</SelectItem>
                <SelectItem value="planned">Planned</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="dropped">Dropped</SelectItem>
              </SelectContent>
            </Select>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                  <Trash2 className="w-3 h-3" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove {anime.title}?</AlertDialogTitle>
                  <AlertDialogDescription>This will remove the anime from your watchlist. This action cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleRemove(anime)} className="bg-destructive text-destructive-foreground">Remove</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>
    )
  }

  function TabContent({ status }: { status: string }) {
    const items = getByStatus(status)
    if (items.length === 0) return (
      <div className="text-center py-12 text-muted-foreground">
        <Play className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p className="text-sm">No anime in this category</p>
      </div>
    )
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        {items.map(anime => <AnimeCard key={anime.id} anime={anime} />)}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Watchlist</h1>
          <p className="text-muted-foreground text-sm mt-1">{watchlist.length} anime tracked</p>
        </div>
        <Dialog open={addDialogOpen} onOpenChange={(open) => { setAddDialogOpen(open); if (!open) resetForm() }}>
          <DialogTrigger asChild>
            <Button className="gap-1.5"><Plus className="w-4 h-4" /> Add Anime</Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editId ? 'Edit Anime' : 'Add Anime'}</DialogTitle>
              <DialogDescription>Fill in the anime details below.</DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-4 p-1">
                <div><Label>Title *</Label><Input placeholder="e.g. Attack on Titan" value={formData.title} onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Total Episodes</Label><Input type="number" min="0" placeholder="24" value={formData.totalEpisodes} onChange={(e) => setFormData(prev => ({ ...prev, totalEpisodes: e.target.value }))} /></div>
                  <div><Label>Current Episode</Label><Input type="number" min="0" placeholder="0" value={formData.currentEpisode} onChange={(e) => setFormData(prev => ({ ...prev, currentEpisode: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Status</Label>
                    <Select value={formData.status} onValueChange={(val) => setFormData(prev => ({ ...prev, status: val as AnimeEntry['status'] }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="watching">Watching</SelectItem>
                        <SelectItem value="planned">Planned</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="dropped">Dropped</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Rating (1-10)</Label><Input type="number" min="1" max="10" value={formData.rating} onChange={(e) => setFormData(prev => ({ ...prev, rating: e.target.value }))} /></div>
                </div>
                <div><Label>Genres (comma-separated)</Label><Input placeholder="Action, Fantasy, Drama" value={formData.genres} onChange={(e) => setFormData(prev => ({ ...prev, genres: e.target.value }))} /></div>
                <div><Label>Notes</Label><Textarea placeholder="Personal notes..." value={formData.notes} onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))} rows={3} /></div>
              </div>
            </ScrollArea>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
              <Button onClick={handleSave} disabled={!formData.title.trim()}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search anime..." className="pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Sort by" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="dateAdded">Date Added</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="rating">Rating</SelectItem>
            <SelectItem value="progress">Progress</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="all">
        <TabsList className="bg-muted">
          <TabsTrigger value="all">All <Badge variant="outline" className="ml-1.5 text-[10px] px-1.5">{filteredList.length}</Badge></TabsTrigger>
          <TabsTrigger value="watching">Watching <Badge className="ml-1.5 text-[10px] px-1.5 bg-primary text-primary-foreground">{getByStatus('watching').length}</Badge></TabsTrigger>
          <TabsTrigger value="planned">Planned <Badge className="ml-1.5 text-[10px] px-1.5 bg-accent text-accent-foreground">{getByStatus('planned').length}</Badge></TabsTrigger>
          <TabsTrigger value="completed">Done <Badge variant="outline" className="ml-1.5 text-[10px] px-1.5">{getByStatus('completed').length}</Badge></TabsTrigger>
          <TabsTrigger value="dropped">Dropped <Badge className="ml-1.5 text-[10px] px-1.5 bg-destructive text-destructive-foreground">{getByStatus('dropped').length}</Badge></TabsTrigger>
        </TabsList>
        <TabsContent value="all"><TabContent status="all" /></TabsContent>
        <TabsContent value="watching"><TabContent status="watching" /></TabsContent>
        <TabsContent value="planned"><TabContent status="planned" /></TabsContent>
        <TabsContent value="completed"><TabContent status="completed" /></TabsContent>
        <TabsContent value="dropped"><TabContent status="dropped" /></TabsContent>
      </Tabs>
    </div>
  )
}

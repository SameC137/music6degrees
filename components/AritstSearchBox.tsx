'use client'

import { useEffect, useRef, useState } from 'react'

import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { Badge } from '@/components/ui/badge'


import { cn } from '@/lib/utils'
import { Artist } from '@/lib/types'


const ArtistSearchBox = ({ ariaLabel, placeholder = "Search artist...",onChange }: { ariaLabel: string, placeholder: string, onChange:(id:number)=>void }) => {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<string | null>()
  const [searchString, setSearchString] = useState('')
  const [artists, setArtists] = useState<Artist[]>([] as Artist[])
  const [loading, setLoading] = useState(false)
  const debounceTimer = useRef<NodeJS.Timeout | null>(null)

  

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    if (searchString.length < 2) {
      setArtists([])
      return
    }

    // Debounce search
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }

    debounceTimer.current = setTimeout(async () => {
      setLoading(true)
      try {
        const response = await fetch(`/api/artists/search?search_term=${encodeURIComponent(searchString)}`,{ signal })
        if (response.ok) {
          const data = await response.json()
          console.log("Artists", data)
          setArtists(data)
        } else {
          setArtists([])
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') {
          console.log('Fetch aborted');
          return;
        }
        console.error('Error fetching artists:', error);
        setArtists([])
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    }, 300)

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
      controller.abort();
    }
  }, [searchString])


  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          role='combobox'
          aria-expanded={open}
          className='w-full max-w-xs justify-between'
          aria-label={ariaLabel}
        >
          {value ? artists.find(artists => artists.id.toString() === value)?.name : placeholder}
          <ChevronsUpDownIcon className='opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start" side="bottom">
        <Command shouldFilter={false} >
          <CommandInput placeholder={placeholder} onValueChange={(search_value) => {
            setSearchString(search_value)
           
          }} className='h-9' />
          <CommandList>
            {loading ? (
              <CommandEmpty>Searching...</CommandEmpty>
            ) : artists.length === 0 ? (
              <CommandEmpty>
                {searchString.length < 2 ? 'Type at least 2 characters to search' : 'No Artists found'}
              </CommandEmpty>
            ) : (
              <CommandGroup>
                {artists.map((artist:Artist) => (
                  <CommandItem
                    key={artist.id}
                    value={artist.id.toString()}
                    onSelect={() => {
                      setValue(artist.id.toString())
                      onChange(artist.id)
                      setOpen(false)
                    }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div className='w-full'>{artist.name} : <span className='text-sm'>{artist.artist_type?.name}</span></div>
                    {artist.comment && (<div className='w-full italic text-xs'>{artist.comment} </div>)}
                    {artist.artist_tags && artist.artist_tags.length > 0 && (
                      <div className="w-full flex flex-wrap gap-2">
                        {artist.artist_tags.sort((a ,b )=>b.count-a.count)?.map((tag) => (
                          <Badge variant="outline" key={`${artist.id}-tag-${tag.tag_ref.name}`}>{tag.tag_ref.name}</Badge>
                        ))}
                      </div>
                    )}

                    <CheckIcon className={cn('ml-auto', value === artist.id.toString() ? 'opacity-100' : 'opacity-0')} />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export default ArtistSearchBox

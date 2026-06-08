/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useMemo, useEffect, useRef, Suspense } from 'react';
import { Artist, Recording, Release } from '@/lib/types'
import SidebarList from '@/components/SidebarList';
import ArtistSearchBox from '@/components/AritstSearchBox';
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar"
import dynamic from 'next/dynamic';
import { Route } from 'lucide-react';

const ForceGraph3DComponent = dynamic(() => import('@/components/ForceGraph3D'), { ssr: false });



function Artist3DGraphContent() {
    const [graphData, setGraphData] = useState<{ nodes: any[], links: any[] }>({ nodes: [], links: [] });

    const [artists, setArtists] = useState<Map<number, Artist> | null>(null)
    const [recodings, setRecordings] = useState<Map<number, Recording> | null>(null)
    const [releases, setReleases] = useState<Map<number, Release> | null>(null)
    const [sideBarOpen,setSidbarOpen]=useState(false);

    const searchParams = useSearchParams()

    const start = searchParams.get('source')
    const end = searchParams.get('target')

    const { replace } = useRouter()
    const pathname = usePathname()
    const initialStart = start && !isNaN(parseInt(start)) ? parseInt(start) : null
    const initialEnd = end && !isNaN(parseInt(end)) ? parseInt(end) : null

    const [source, setSource] = useState(initialStart);
    const [target, setTarget] = useState(initialEnd);

    // Track viewport size to adjust layout for small screens
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const updateIsMobile = () => {
            if (typeof window === 'undefined') return;
            setIsMobile(window.innerWidth < 768);
        };

        updateIsMobile();
        window.addEventListener('resize', updateIsMobile);
        return () => window.removeEventListener('resize', updateIsMobile);
    }, []);

    function handleSearch(query: string, value: string) {
        const params = new URLSearchParams(searchParams);
        if (value) {
            params.set(query, value);
        } else {
            params.delete(query);
        }
        replace(`${pathname}?${params.toString()}`);
    }

    const fetchGraph = async ({ source, target }: { source: number, target: number }) => {
        const res = await fetch(`/api/search?start=${source}&end=${target}`);
        const paths = await res.json();
        const rawNodes: any[] = [];
        const rawLinks: any[] = [];
        const visitedNodes = new Set();
        const edgeIdSet = new Set();
        const artistsMap = new Map()
        const recordingMap = new Map()
        const releaseMap = new Map()

        if (paths.data.length == 0) {
            if (paths.meta.artists.length > 0) {
                paths.meta.artists.map((a: Artist) => {
                    artistsMap.set(a.id, a)
                    const idStr = a.id.toString();
                    rawNodes.push({
                        id: idStr,
                        name: a.name,
                        itemStyle: { color: '#10b981' }
                    });
                })
            }
            setGraphData({ nodes: rawNodes, links: [] });
            setArtists(artistsMap)
            setRecordings(recordingMap)
            setReleases(releaseMap)
            return
        }

        paths.meta.artists.map((a: Artist) => artistsMap.set(a.id, a))
        paths.meta.releases.map((a: Release) => releaseMap.set(a.id, a))
        paths.meta.recordings.map((a: Recording) => recordingMap.set(a.id, a))

        setArtists(artistsMap)
        setRecordings(recordingMap)
        setReleases(releaseMap)

        const getEdgeLabel = (connection: { connection_type: string, recording_id?: number, release_id?: number, releationship_id?: number }) => {
            switch (connection.connection_type) {
                case "recording":
                    const rec = recordingMap.get(connection.recording_id)
                    return `${rec.credit_details.name} - ${rec.name}`
                case "release":
                    const rel = releaseMap.get(connection.release_id)
                    return `${rel.credit_details.name} - ${rel.name}`
                default:
                    return connection.connection_type
            }
        }

        const getEdgeColor = (connection: { connection_type: string, recording_id?: number, release_id?: number, releationship_id?: number }) => {
            switch (connection.connection_type) {
                case "recording": return "#6366f1"
                case "release": return "#FF00FF"
                default: return "#52c47f"
            }
        }

        paths.data.forEach((pathObj: any) => {
            pathObj.path.forEach((artistId: number) => {
                const idStr = artistId.toString();
                if (!visitedNodes.has(idStr)) {
                    const artistName = artistsMap.get(artistId)?.name
                    rawNodes.push({
                        id: idStr,
                        name: artistName,
                        itemStyle: {
                            color: (idStr === target?.toString() || idStr === source?.toString()) ? '#10b981' : '#6366f1'
                        }
                    });
                    visitedNodes.add(idStr);
                }
            });

            pathObj.edges.forEach((edge: any) => {
                const prevId = edge.source_artist.toString()
                const idStr = edge.target_artist.toString()
                const [firstKey, lastKey] = [prevId, idStr].sort()

                let uniqueSpecifier = edge.connection_type;
                if (edge.connection_type === 'recording' && edge.recording_id) {
                    uniqueSpecifier = `rec-${edge.recording_id}`;
                } else if (edge.connection_type === 'release' && edge.release_id) {
                    uniqueSpecifier = `rel-${edge.release_id}`;
                }

                const edgeId = `${firstKey}-${lastKey}-${uniqueSpecifier}`;

                if (!edgeIdSet.has(edgeId)) {
                    const edgeLabel = getEdgeLabel(edge)
                    rawLinks.push({
                        edgeId,
                        source: prevId,
                        target: idStr,
                        edgeLabel,
                        lineStyle: { color: getEdgeColor(edge), }
                    });
                    edgeIdSet.add(edgeId);
                }
            })
        });

        setGraphData({ nodes: rawNodes, links: rawLinks });
    };

    useEffect(() => {
        if (initialStart && initialEnd) {
            fetchGraph({ source: initialStart, target: initialEnd })
        }
    }, [initialStart, initialEnd])

    const fgRef = useRef<any>(null);

    const handleFocusNode = (id: string) => {
        fgRef.current?.focusNode(id);
    };

    return (
        <SidebarProvider style={{ "--sidebar-width": "30rem" } as React.CSSProperties} open={sideBarOpen}>
            <SidebarInset>
                <div className=" @container/main min-h-screen bg-[#0a0a0a] relative flex flex-1 flex-col p-2 box-border pt-5">
                    <div className=" z-50 flex space-between gap-2 rounded-xl md:left-4 ">
                        <div className='w-full md:w-fit z-50 flex md:flex-row flex-col gap-2 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xl p-3 shadow-xl md:left-4 md:right-auto '>
                            <div className="text-black">
                                <ArtistSearchBox ariaLabel='source-artist-box' placeholder="Search Source Artist" onChange={(id) => {
                                    handleSearch('source', id.toString())
                                    setSource(id)
                                }} />
                            </div>
                            <div className="md:w-64 text-black">
                                <ArtistSearchBox ariaLabel='source-artist-box' placeholder="Search Target Artist" onChange={(id) => {
                                    handleSearch('target', id.toString())
                                    setTarget(id)
                                }} />
                            </div>
                            <button onClick={() => {
                                if (source && target) {
                                    fetchGraph({ source, target })
                                }
                            }} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-indigo-500 transition-colors flex flex-row items-center justify-center gap-2">
                                Map Path
                                <Route className="w-4 h-4" />
                            </button>
                        </div>
                        <SidebarTrigger onClick={()=>{
                            setSidbarOpen(!sideBarOpen)
                        }} className="mt-2 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-200 md:mt-0 md:ml-auto">
                            Path details
                        </SidebarTrigger>
                    </div>

                    <div className="flex-1 relative">
                        <ForceGraph3DComponent
                            ref={fgRef}
                            data={graphData}
                            onNodeClick={(id) => handleFocusNode(id)}
                            source={source?.toString()}
                            target={target?.toString()}
                        />
                    </div>
                </div>
            </SidebarInset>
            <Sidebar variant="inset" side='right' className='!bg-slate-950' >
                <SidebarHeader className="bg-slate-950 border-b border-slate-800 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-100">Details</p>
                    <p className="text-xs text-slate-400">Artists, recordings, and releases and relationships</p>
                </SidebarHeader>
                <SidebarContent className='bg-slate-950 py-2'>
                    <SidebarList
                        nodes={graphData.nodes}
                        links={graphData.links}
                        releases={Array.from(releases?.values() || [])}
                        recordings={Array.from(recodings?.values() || [])}
                        onFocusNode={handleFocusNode}
                        toggleOpen={(open:boolean)=>{
                            setSidbarOpen(open)
                        }}
                    />
                </SidebarContent>
            </Sidebar>
        </SidebarProvider>
    );
}

export default function Artist3DGraph() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white/40 uppercase tracking-[0.4em] text-xs font-light">
                Initializing Network...
            </div>
        }>
            <Artist3DGraphContent />
        </Suspense>
    );
}

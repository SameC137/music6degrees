/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useMemo, useEffect, useRef, Suspense } from 'react';
import ReactECharts from 'echarts-for-react';
import { Artist, Recording, Release } from '@/lib/types'
import dagre from 'dagre';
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



function ArtistEChartsGraphContent() {
    const [graphData, setGraphData] = useState<{ nodes: any[], links: any[] }>({ nodes: [], links: [] });

    const [artists, setArtists] = useState<Map<number, Artist> | null>(null)
    const [recodings, setRecordings] = useState<Map<number, Recording> | null>(null)
    const [releases, setReleases] = useState<Map<number, Release> | null>(null)
    const chartRef = useRef<InstanceType<typeof ReactECharts>>(null);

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

        const dagreGraph = new dagre.graphlib.Graph();
        dagreGraph.setDefaultEdgeLabel(() => ({}));

        const isSmallScreen =
            typeof window !== 'undefined' ? window.innerWidth < 768 : isMobile;

        dagreGraph.setGraph({
            rankdir: isSmallScreen ? 'TB' : 'LR',
            nodesep: isSmallScreen ? 120 : 80,
            ranksep: isSmallScreen ? 220 : 220,
            marginx: isSmallScreen ? 24 : 40,
            marginy: isSmallScreen ? 72 : 40,
        });

        if (paths.data.length == 0) {
            if (paths.meta.artists.length > 0) {
                paths.meta.artists.map((a: Artist) => {
                    artistsMap.set(a.id, a)

                    const idStr = a.id.toString();
                    rawNodes.push({
                        id: idStr,
                        name: a.name,
                        // symbolSize: [120, 40],
                        symbol: 'circle',
                        itemStyle: {
                            color: '#10b981'
                        }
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
                case "recording":
                    return "#6366f1"
                case "release":
                    return "#FF00FF"
                default:
                    return "#52c47f"
            }

        }


        paths.data.forEach((pathObj: any) => {
            pathObj.path.forEach((artistId: number) => {
                const idStr = artistId.toString();
                if (!visitedNodes.has(idStr)) {
                    // Register node in Dagre with slightly larger hit area for spacing
                    dagreGraph.setNode(idStr, {
                        width: isSmallScreen ? 110 : 140,
                        height: isSmallScreen ? 34 : 40,
                    });
                    const artistName = artistsMap.get(artistId)?.name
                    rawNodes.push({
                        id: idStr,
                        name: artistName,
                        // symbolSize: [120, 40],
                        symbol: 'circle',
                        itemStyle: {
                            color: (idStr === target.toString() || idStr === source.toString()) ? '#10b981' : '#6366f1'
                        }
                    });
                    visitedNodes.add(idStr);
                }
            });

            pathObj.edges.map((edge: any) => {

                const prevId = edge.source_artist.toString()
                const idStr = edge.target_artist.toString()
                const edgeLabel = getEdgeLabel(edge)
                const edgeId = `${prevId}-${idStr}-${edgeLabel}`;

                if (!edgeIdSet.has(edgeId)) {
                    dagreGraph.setEdge(prevId, idStr);
                    rawLinks.push({
                        source: prevId,
                        target: idStr,
                        edgeLabel,
                        label: { formatter: edgeLabel, fontSize: 10, },
                        lineStyle: { color: getEdgeColor(edge), }
                    });
                    edgeIdSet.add(edgeId);
                }
            })


        });

        // Calculate Layout
        dagre.layout(dagreGraph);

        // Apply Dagre positions to ECharts nodes
        const layoutedNodes = rawNodes.map(node => {
            const pos = dagreGraph.node(node.id);
            return {
                ...node,
                x: pos.x,
                y: pos.y
            };
        });



        const edgeCountMap = new Map(); // Tracks how many edges exist between A and B

        const processedLinks = rawLinks.map((link) => {
            // Create a unique key for the pair (order-independent if bidirectional)
            const pairKey = `${link.source}->${link.target}`;

            // Increment count for this pair
            const count = edgeCountMap.get(pairKey) || 0;
            edgeCountMap.set(pairKey, count + 1);

            // Calculate curvature: 0 for the first, then alternating 0.2, -0.2, 0.4, -0.4...
            let curveness = 0;
            if (count > 0) {
                const magnitude = 0.2 * Math.ceil(count / 2);
                curveness = count % 2 === 1 ? magnitude : -magnitude;
            }
            return {
                ...link,
                lineStyle: { ...link.lineStyle, curveness }
            };
        });



        setGraphData({ nodes: layoutedNodes, links: processedLinks });
        return
    };

    const option = useMemo(() => (
        {
            backgroundColor: '#0a0a0a',
            tooltip: {
                trigger: 'item',
                // triggerOn: 'click', 
                // alwaysShowContent: true, 
                enterable: true,
                backgroundColor: '#020617',
                borderColor: '#1e293b',
                textStyle: {
                    color: '#e5e7eb',
                    fontSize: 11,
                },
                confine: true,
                formatter: (params: any) => {
                    if (params.dataType === 'node') {
                        const nodeId = params.data.id;
                        const nodeName = params.data.name;

                        const relatedEdges = graphData.links.filter(
                            (link: any) => link.source === nodeId || link.target === nodeId
                        );

                        if (!relatedEdges.length) {
                            return `<div><strong>${nodeName}</strong><br/><span style="font-size:11px;opacity:0.7;">No connected edges</span></div>`;
                        }

                        // Build a de-duplicated list of connections for this node.
                        const seen = new Set<string>();
                        const uniqueConnections: string[] = [];

                        relatedEdges.forEach((link: any) => {
                            const label = link.edgeLabel || (link.label && link.label.formatter) || '';
                            const key = `${label}`;

                            if (!seen.has(key)) {
                                seen.add(key);
                                uniqueConnections.push(` ${label}`);
                            }
                        });

                        // Limit the number of rows shown, but keep tooltip scrollable.
                        const visibleConnections = uniqueConnections;

                        const connectionsHtml = visibleConnections
                            .map((text) => `<div class="tooltip-row" style="margin-bottom:2px;">${text}</div>`)
                            .join('');

                        // Scrollable inner container so long lists don't blow up the tooltip.
                        return `<div>
  <div style="font-weight:600;margin-bottom:4px;">${nodeName}</div>
  <div style="font-size:11px;opacity:0.85;margin-bottom:4px;">Connected edges</div>
  <div style="font-size:11px;max-height:200px;overflow-y:auto;padding-right:4px;z-index:2000">${connectionsHtml}</div>
</div>`;
                    }

                    if (params.dataType === 'edge') {
                        const data = params.data || {};
                        const label =
                            data.edgeLabel ||
                            (data.label && data.label.formatter) ||
                            '';
                        return label;
                    }

                    return '';
                },
            },
            series: [
                {
                    type: 'graph',
                    layout: 'none',
                    roam: true,
                    draggable: true,
                    trigger: true,
                    symbol: 'roundRect',
                    // Slightly smaller nodes and text on small screens to reduce clutter
                    symbolSize: isMobile ? [80, 30] : [110, 38],

                    // Start zoomed out a bit on small screens so the layout breathes
                    zoom: isMobile ? 0.65 : 1,
                    center: ['50%', '50%'],
                    scaleLimit: {
                        min: 0.4,
                        max: 2.5,
                    },

                    label: {
                        show: true,
                        color: '#e5e7eb',
                        fontSize: isMobile ? 10 : 11,
                        overflow: 'truncate',
                    },

                    itemStyle: {
                        opacity: 0.9,
                    },

                    lineStyle: {
                        // color: '#6366f1',
                        width: isMobile ? 1 : 1.25,
                        opacity: isMobile ? 0.4 : 0.45,
                        curveness: 0.2,
                    },

                    edgeLabel: {
                        show: false, // 🔑 hide by default
                        formatter: '{c}',
                        fontSize: 10,
                        color: '#94a3b8',
                    },

                    emphasis: {
                        focus: 'adjacency',
                        scale: true,
                        lineStyle: {
                            width: isMobile ? 2 : 2.5,
                            opacity: 0.9,
                        },
                        edgeLabel: {
                            show: true, // 🔑 labels only on hover
                        },
                        itemStyle: {
                            opacity: 1,
                        },
                    },

                    blur: {
                        itemStyle: {
                            opacity: 0.15,
                        },
                        lineStyle: {
                            opacity: 0.05,
                        },
                    },

                    data: graphData.nodes,
                    links: graphData.links,

                },
            ]
        }

    ), [graphData, isMobile]);

    useEffect(() => {
        if (initialStart && initialEnd) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            fetchGraph({ source: initialStart, target: initialEnd })
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialStart, initialEnd])

    return (
        <SidebarProvider style={
            {
                "--sidebar-width": "30rem",
            } as React.CSSProperties
        }>
            <SidebarInset>
                <div className=" @container/main min-h-screen bg-[#0a0a0a] relative flex flex-1 flex-col p-2 box-border pt-5">
                    <div className=" z-50 flex space-between  gap-2 rounded-xl md:left-4  ">
                        <div className='w-full md:w-fit z-50 flex md:flex-row flex-col gap-2 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xl p-3 shadow-xl md:left-4 md:right-auto '>
                            <div className="text-black"><ArtistSearchBox ariaLabel='source-artist-box' placeholder="Search Source Artist" onChange={(id) => {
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
                            }} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-indigo-500 transition-colors">
                                Visualize
                            </button>
                        </div>
                        {/* <input
                    placeholder="Source ID"
                    className="border p-2 rounded bg-slate-50 text-slate-900"
                    value={source} onChange={(e) => setSource(e.target.value)}
                />
                <input
                    placeholder="Target ID"
                    className="border p-2 rounded bg-slate-50 text-slate-900"
                    value={target} onChange={(e) => setTarget(e.target.value)}
                /> */}

                        <SidebarTrigger className="mt-2 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-200 md:mt-0 md:ml-auto">
                            Path details
                        </SidebarTrigger>
                    </div>

                    <div className="flex-1 relative">

                        <ReactECharts
                            option={option}
                            style={{ height: '100%', width: '100%' }}
                            notMerge={true}
                            ref={chartRef}
                            onEvents={{
                                onmouseover: (e: any) => {
                                    console.log("onmouseover", e)
                                },
                                onmousedown: (e: any) => {
                                    console.log("down", e)
                                },
                                onmouseenter: (e: any) => {
                                    console.log("enter", e)
                                }
                            }}
                        />
                    </div>
                </div>
            </SidebarInset>
            <Sidebar
                variant="inset"
                side='right'
                className='!bg-slate-950'
            >
                <SidebarHeader className="bg-slate-950 border-b border-slate-800 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-100">
                        Details
                    </p>
                    <p className="text-xs text-slate-400">
                        Artists, recordings, and releases .
                    </p>
                </SidebarHeader>
                <SidebarContent className='bg-slate-950  py-2'>
                    <SidebarList
                        nodes={graphData.nodes}
                        links={graphData.links}
                        releases={Array.from(releases?.values() || [])}
                        recordings={Array.from(recodings?.values() || [])}
                        chartRef={chartRef}
                    />
                </SidebarContent>
            </Sidebar>
        </SidebarProvider>
    );
}


export default function ArtistEChartsGraph() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-white/40 uppercase tracking-[0.4em] text-xs font-light">
                Initializing Network...
            </div>
        }>
            <ArtistEChartsGraphContent />
        </Suspense>
    );
}

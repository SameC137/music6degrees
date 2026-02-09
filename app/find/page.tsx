/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState, useMemo, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import {Artist, Recording, Release} from '@/app/lib/types'
import dagre from 'dagre';

export default function ArtistEChartsGraph() {
    const [graphData, setGraphData] = useState<{ nodes: any[], links: any[] }>({ nodes: [], links: [] });
    const [source, setSource] = useState('1022809');
    const [target, setTarget] = useState('1715086');
    const [artists,setArtists]=useState<Map<number,any>|null>(null)
    const [recodings,setRecordings]=useState<Map<number,any>|null>(null)
    const [releases,setReleases]=useState<Map<number,any>|null>(null)


    


    const fetchGraph = async () => {
        const res = await fetch(`/api/search?start=${source}&end=${target}`);
        const paths = await res.json();

        const dagreGraph = new dagre.graphlib.Graph();
        dagreGraph.setDefaultEdgeLabel(() => ({}));
        dagreGraph.setGraph({ rankdir: 'LR', nodesep: 70, ranksep: 200 });

        const rawNodes: any[] = [];
        const rawLinks: any[] = [];
        const visitedNodes = new Set();
        const edgeIdSet = new Set();
        const artistsMap=new Map()
        
        const recordingMap=new Map()
        
        const releaseMap=new Map()

        paths.meta.artists.map((a:Artist)=>artistsMap.set(a.id,a))
        
        paths.meta.releases.map((a:Release)=>releaseMap.set(a.id,a))
        
        paths.meta.recordings.map((a:Recording)=>recordingMap.set(a.id,a))

        setArtists(artistsMap)
        setRecordings(recordingMap)
        setReleases(releaseMap)


        const getEdgeLabel=(connection:{connection_type:string,recording_id?:number,release_id?:number,releationship_id?:number})=>{

            switch(connection.connection_type){
                case "recording":
                    return recordingMap.get(connection.recording_id).name
                case "release":
                    return releaseMap.get(connection.release_id).name
                default:
                    return connection.connection_type
            }

            }


        console.log("Path Data",paths.data)


        paths.data.forEach((pathObj: any) => {
            pathObj.path.forEach((artistId: number, index: number) => {
                const idStr = artistId.toString();
                if (!visitedNodes.has(idStr)) {
                    // Register node in Dagre
                    dagreGraph.setNode(idStr, { width: 120, height: 40 });
                    const artistName=artistsMap.get(artistId).name
                    console.log(idStr,artistName)
                    rawNodes.push({
                        id: idStr,
                        name: artistName,
                        // symbolSize: [120, 40],
                        symbol: 'circle',
                        itemStyle: {
                            color: (idStr === target || idStr === source) ? '#10b981' : '#6366f1'
                        }
                    });
                    visitedNodes.add(idStr);
                }
            });

            pathObj.edges.map((edge:any)=>{

                const prevId = edge.source_artist.toString()
                const idStr=edge.target_artist.toString()
                const edgeLabel = getEdgeLabel(edge)
                const edgeId = `${prevId}-${idStr}-${edgeLabel}`;

                if (!edgeIdSet.has(edgeId)) {
                    dagreGraph.setEdge(prevId, idStr);
                    rawLinks.push({
                        source: prevId,
                        target: idStr,
                        label: { show: true, formatter: edgeLabel, fontSize: 10, color: '#94a3b8' },
                        lineStyle: { curveness: 0.2, color: '#6366f1', width: 2 }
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
            lineStyle: { curveness }
        };
    });



        setGraphData({ nodes: layoutedNodes, links: processedLinks });
    };

    const option = useMemo(() => (
        {
            backgroundColor: '#0f172a',
            tooltip: {},
            series: [
                {
                    type: 'graph',
                    layout: 'none',
                    // layout: 'force', // Enable the auto-layout engine
                    roam: true,      // Allows zooming and panning
                    draggable: true, // Allows you to manually move nodes to fix overlaps
                    
                    expandAndCollapse: true,
                    // Adjust the physical simulation
                    force: {
                        repulsion: 2500,     // Increased from default (50) to push nodes far apart
                        gravity: 0.1,        // Slight pull to the center to keep the graph from flying away
                        // edgeLength: [150, 300], // The "spring" length between artists
                        layoutAnimation: true
                    },
        
                    // Node Styling
                    symbol: 'roundRect',
                    symbolSize: [120, 40],
                    label: {
                        show: true,
                        position: 'inside',
                        color: '#fff',
                        fontSize: 12
                    },
        
                    // Edge / Label Styling to prevent overlap
                    edgeLabel: {
                        show: true,
                        position: 'middle',
                        distance: 10,
                        formatter: '{c}', 
                        color: '#94a3b8',
                        fontSize: 11
                    },

                    
        
                    lineStyle: {
                        color: '#6366f1',
                        width: 2,
                        curveness: 0.2, // Essential for multiple edges between same artists
                        // opacity: 0.7
                    },
        
                    emphasis: {
                        focus: 'adjacency',
                        lineStyle: { width: 4 }
                    },
        
                   
                data: graphData.nodes,
                links: graphData.links,
                }
            ]
        }
        
    //     {
    //     backgroundColor: '#0f172a',
    //     tooltip: {},
    //     series: [
    //         {
    //             type: 'graph',
    //             layout: 'none', // Use our Dagre coordinates
    //             coordinateSystem: 'view',
    //             roam: true, // Enable zoom/pan
    //             label: {
    //                 show: true,
    //                 position: 'inside',
    //                 color: '#fff'
    //             },
    //             edgeSymbol: ['none', 'arrow'],
    //             edgeSymbolSize: [4, 10],
    //             data: graphData.nodes,
    //             links: graphData.links,
    //             lineStyle: {
    //                 opacity: 0.9,
    //                 width: 2,
    //                 curveness: 0
    //             },
    //             emphasis: {
    //                 focus: 'adjacency',
    //                 lineStyle: { width: 4 }
    //             }
    //         }
    //     ]
    // }

), [graphData]);

useEffect(()=>{

    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchGraph()
},[])

    return (
        <div className="w-full h-screen bg-slate-900 relative">
            <div className="absolute top-4 left-4 z-50 flex gap-2 bg-white p-3 rounded-xl shadow-xl">
                <input
                    placeholder="Source ID"
                    className="border p-2 rounded bg-slate-50 text-slate-900"
                    value={source} onChange={(e) => setSource(e.target.value)}
                />
                <input
                    placeholder="Target ID"
                    className="border p-2 rounded bg-slate-50 text-slate-900"
                    value={target} onChange={(e) => setTarget(e.target.value)}
                />
                <button onClick={fetchGraph} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-indigo-500 transition-colors">
                    Visualize
                </button>
            </div>

            <ReactECharts 
                option={option} 
                style={{ height: '100%', width: '100%' }} 
                notMerge={true} 
            />
        </div>
    );
}
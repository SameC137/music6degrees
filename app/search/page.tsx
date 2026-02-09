/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useState } from 'react';
import ReactFlow, {
    useNodesState,
    useEdgesState,
    MarkerType,
    Background,
    Controls,
    ConnectionLineType
} from 'reactflow';
import dagre from 'dagre';
import 'reactflow/dist/style.css';
import { Artist, Release, Recording } from '../lib/types';

// Initialize Dagre graph
const dagreGraph = new dagre.graphlib.Graph();
dagreGraph.setDefaultEdgeLabel(() => ({}));

const getLayoutedElements = (nodes: any[], edges: any[]) => {
    // 1. Increase separation to accommodate edge labels
    dagreGraph.setGraph({
        rankdir: 'LR',
        nodesep: 100, // Increased vertical gap between nodes in the same column
        ranksep: 250, // Significant increase to allow space for long edge labels
        marginx: 50,
        marginy: 50,
        align: 'DL'   // Align nodes to the bottom-left of their rank to straighten lines
    });

    nodes.forEach((node) => {
        // 2. Dynamic sizing: If labels vary, you might want to measure them, 
        // but 180x60 is a safer "container" size for these Artist IDs.
        dagreGraph.setNode(node.id, { width: 180, height: 60 });
    });

    edges.forEach((edge) => {
        // 3. Add minlen: This forces edges to be longer, 
        // giving the 'recording' labels more room to breathe.
        dagreGraph.setEdge(edge.source, edge.target, { minlen: 2 });
    });

    dagre.layout(dagreGraph);

    nodes.forEach((node) => {
        const nodeWithPosition = dagreGraph.node(node.id);
        node.position = {
            x: nodeWithPosition.x - 90, // Half of width (180/2)
            y: nodeWithPosition.y - 30, // Half of height (60/2)
        };
    });

    return { nodes, edges };
};

export default function OptimizedArtistGraph() {
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [source, setSource] = useState('');
    const [target, setTarget] = useState('');

    const fetchGraph = async () => {
        const res = await fetch(`/api/search?start=${source}&end=${target}`);
        const paths = await res.json();

        const rawNodes: any[] = [];
        const rawEdges: any[] = [];
        const visitedNodes = new Set();
        const edgeMap = new Map();

        const artistsMap = new Map()

        const recordingMap = new Map()

        const releaseMap = new Map()


        paths.meta.artists.map((a: Artist) => artistsMap.set(a.id, a))

        paths.meta.releases.map((a: Release) => releaseMap.set(a.id, a))

        paths.meta.recordings.map((a: Recording) => recordingMap.set(a.id, a))



        const getEdgeLabel = (connection: { connection_type: string, recording_id?: number, release_id?: number, releationship_id?: number }) => {

            switch (connection.connection_type) {
                case "recording":
                    return recordingMap.get(connection.recording_id).name
                case "release":
                    return releaseMap.get(connection.release_id).name
                default:
                    return connection.connection_type
            }

        }

        paths.data.forEach((pathObj: any) => {
            pathObj.path.forEach((artistId: number, index: number) => {
                if (!visitedNodes.has(artistId)) {
                    rawNodes.push({
                        id: artistId.toString(),
                        data: { label: artistsMap.get(artistId).name },
                        position: { x: 0, y: 0 }, // Dagre will overwrite this
                        style: {
                            background: artistId === parseInt(target) || artistId == parseInt(source) ? '#10b981' : '#6366f1',
                            color: '#fff',
                            borderRadius: '8px',
                            padding: '10px',
                            width: 150
                        }
                    });
                    visitedNodes.add(artistId);
                }
            });

            pathObj.edges.forEach((edge: any) => {
                const prevId = edge.source_artist.toString()
                const idStr = edge.target_artist.toString()
                const edgeLabel = getEdgeLabel(edge)

                const edgeId = `${prevId}-${idStr}-${edgeLabel}`;

                if (edgeMap.has(edgeId)) {
                    return
                }

                const newEdge = {
                    id: edgeId,
                    source: prevId,
                    target: idStr,
                    type: ConnectionLineType.SmoothStep,
                    animated: false,
                    label: getEdgeLabel(edge),
                    labelStyle: { fill: '#94a3b8', fontWeight: 700, fontSize: 10 },
                    labelBgPadding: [8, 4],
                    labelBgBorderRadius: 4,
                    labelBgStyle: { fill: '#f8fafc', color: '#fff', fillOpacity: 0.7 },

                    markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
                    style: { stroke: '#6366f1', strokeWidth: 2 }
                }

                edgeMap.set(edgeId, newEdge)

                rawEdges.push(newEdge);

            });
        })


        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
            rawNodes,
            rawEdges
        );

        setNodes([...layoutedNodes]);
        setEdges([...layoutedEdges]);
    };

    return (
        <div className="w-full h-screen bg-slate-900">
            <div className="absolute top-4 left-4 z-50 flex gap-2 bg-white p-3 rounded-xl shadow-xl">
                <input
                    placeholder="Source ID"
                    className="border p-2 rounded bg-slate-50"
                    value={source} onChange={(e) => setSource(e.target.value)}
                />
                <input
                    placeholder="Target ID"
                    className="border p-2 rounded bg-slate-50"
                    value={target} onChange={(e) => setTarget(e.target.value)}
                />
                <button onClick={fetchGraph} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold">
                    Visualize
                </button>
            </div>

            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                connectionLineType={ConnectionLineType.SmoothStep}
                fitView
            >
                <Background color="#334155" gap={20} />
                <Controls />
            </ReactFlow>
        </div>
    );
}
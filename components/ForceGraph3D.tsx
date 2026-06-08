'use client'
import { useIsMobile } from '@/hooks/use-mobile';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import ForceGraph3D, { ForceGraphMethods } from 'react-force-graph-3d';
import * as THREE from 'three';

interface ForceGraph3DProps {
    data: {
        nodes: any[];
        links: any[];
    };
    onNodeClick?: (nodeId: string) => void;
    source?: string;
    target?: string;
}

export interface ForceGraph3DHandle {
    focusNode: (nodeId: string) => void;
}

const NodeTooltipContent = ({ node, links }: { node: any, links: any[] }) => {
    const nodeId = node.id;
    const nodeName = node.name;

    const relatedEdges = links.filter(
        (link: any) => link.source.id === nodeId || link.target.id === nodeId || link.source === nodeId || link.target === nodeId
    );

    const seen = new Set<string>();
    const uniqueConnections: string[] = [];

    relatedEdges.forEach((link: any) => {
        const label = link.edgeLabel || '';
        if (label && !seen.has(label)) {
            seen.add(label);
            uniqueConnections.push(label);
        }
    });

    return (
        <>
            <div style={{ fontWeight: 600, marginBottom: '6px', color: '#fff', fontSize: '13px' }}>{nodeName}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Connected edges</div>
            <div style={{ fontSize: '11px', maxHeight: '150px', overflowY: 'auto', color: '#e2e8f0' }}>
                {uniqueConnections.length > 0 ? (
                    uniqueConnections.map((text, i) => (
                        <div key={i} style={{ marginBottom: '2px', paddingLeft: '8px', borderLeft: '2px solid #6366f1' }}>{text}</div>
                    ))
                ) : (
                    <div style={{ opacity: 0.7 }}>No connections</div>
                )}
            </div>
        </>
    );
};

const LinkTooltipContent = ({ link }: { link: any }) => (
    <div style={{ fontSize: '11px', color: '#e2e8f0' }}>{link.edgeLabel}</div>
);

const ForceGraph3DComponent = React.forwardRef<ForceGraph3DHandle, ForceGraph3DProps>(({ data, onNodeClick, source, target }, ref) => {
    const fgRef = useRef<any>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [pinnedItem, setPinnedItem] = useState<{ type: 'node' | 'link', data: any } | null>(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

    const isMobile = useIsMobile();
    const hasZoomedRef = useRef(false);

    // Reset zoomed state when data changes
    useEffect(() => {
        hasZoomedRef.current = false;
    }, [data]);

    // Handle resizing
    useEffect(() => {
        if (!containerRef.current) return;

        const resizeObserver = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                setDimensions({ width, height });
            }
        });

        resizeObserver.observe(containerRef.current);

        return () => resizeObserver.disconnect();
    }, []);

    // Update tooltip position on every frame if an item is pinned (only needed on desktop)
    useEffect(() => {
        if (!pinnedItem || !fgRef.current || isMobile) return;

        let animationFrameId: number;
        const updatePos = () => {
            const item = pinnedItem.data;
            let coords;
            if (pinnedItem.type === 'node') {
                coords = fgRef.current.graph2ScreenCoords(item.x, item.y, item.z);
            } else {
                const sx = item.source.x, sy = item.source.y, sz = item.source.z;
                const tx = item.target.x, ty = item.target.y, tz = item.target.z;
                coords = fgRef.current.graph2ScreenCoords((sx + tx) / 2, (sy + ty) / 2, (sz + tz) / 2);
            }
            if (coords) {
                setTooltipPos({ x: coords.x, y: coords.y });
            }
            animationFrameId = requestAnimationFrame(updatePos);
        };

        updatePos();
        return () => cancelAnimationFrame(animationFrameId);
    }, [pinnedItem, isMobile]);

    const getTooltipString = (item: any, type: 'node' | 'link') => {
        if (type === 'node') {
            const nodeId = item.id;
            const nodeName = item.name;
            const relatedEdges = graphData.links.filter(
                (link: any) => link.source.id === nodeId || link.target.id === nodeId || link.source === nodeId || link.target === nodeId
            );
            const seen = new Set<string>();
            const uniqueConnections: string[] = [];
            relatedEdges.forEach((link: any) => {
                const label = link.edgeLabel || '';
                if (label && !seen.has(label)) {
                    seen.add(label);
                    uniqueConnections.push(label);
                }
            });
            const connectionsHtml = uniqueConnections
                .map((text) => `<div style="margin-bottom:2px; padding-left: 8px; border-left: 2px solid #6366f1;">${text}</div>`)
                .join('');

            return `
                <div style="background: rgba(15, 23, 42, 0.95); padding: 10px; border-radius: 8px; border: 1px solid #475569; color: #f8fafc; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5); min-width: 150px;">
                    <div style="font-weight: 600; margin-bottom: 6px; color: #fff; font-size: 13px;">${nodeName}</div>
                    <div style="font-size: 10px; color: #94a3b8; margin-bottom: 4px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.05em;">Connected edges</div>
                    <div style="font-size: 11px; max-height: 150px; overflow-y: auto; color: #e2e8f0;">
                        ${connectionsHtml || 'No connections'}
                    </div>
                </div>
            `;
        } else {
            return `
                <div style="background: rgba(15, 23, 42, 0.95); padding: 8px; border-radius: 4px; border: 1px solid #475569; color: #f8fafc;">
                    <div style="font-size: 11px;">${item.edgeLabel}</div>
                </div>
            `;
        }
    };

    const graphData = useMemo(() => {
        const linkCounts: Record<string, number> = {};
        const links = data.links.map(l => {
            const pairId = [l.source, l.target].sort().join('-');
            linkCounts[pairId] = (linkCounts[pairId] || 0) + 1;

            return {
                ...l,
                source: l.source,
                target: l.target,
                color: l.lineStyle?.color || '#4f46e5',
                curvature: (linkCounts[pairId] - 1) * 0.2
            };
        });

        return {
            nodes: data.nodes.map(n => ({
                ...n,
                id: n.id,
                name: n.name,
                color: (n.id === source || n.id === target) ? '#10b981' : (n.itemStyle?.color || '#6366f1'),
            })),
            links
        };
    }, [data, source, target]);

    /**
     * Custom zoom-to-fit that projects nodes onto the camera's current view
     * plane and fits the visible width × height, ignoring depth.
     * Users can zoom out manually after rotating if needed.
     */
    const zoomToFitCustom = useCallback((transitionDuration: number = 0, paddingPct: number = 1) => {
        if (!fgRef.current) return;

        const fg = fgRef.current;
        const camera = fg.camera() as THREE.PerspectiveCamera;
        const nodes = graphData.nodes as any[];

        if (!nodes.length) return;

        // World-space center of all nodes
        let sumX = 0, sumY = 0, sumZ = 0;
        for (const node of nodes) {
            sumX += node.x ?? 0;
            sumY += node.y ?? 0;
            sumZ += node.z ?? 0;
        }
        const center = new THREE.Vector3(sumX / nodes.length, sumY / nodes.length, sumZ / nodes.length);

        // Camera's view-space axes
        camera.updateMatrixWorld();
        const camRight = new THREE.Vector3();
        const camUp = new THREE.Vector3();
        const camForward = new THREE.Vector3();
        camera.getWorldDirection(camForward);
        camRight.crossVectors(camForward, camera.up).normalize();
        camUp.crossVectors(camRight, camForward).normalize();

        // Project each node onto the camera's view plane to find 2D extents
        let maxViewH = 0; // max half-extent along camUp (height)
        let maxViewW = 0; // max half-extent along camRight (width)

        for (const node of nodes) {
            const pos = new THREE.Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0);
            const offset = pos.clone().sub(center);

            const projH = Math.abs(offset.dot(camUp));
            const projW = Math.abs(offset.dot(camRight));

            if (projH > maxViewH) maxViewH = projH;
            if (projW > maxViewW) maxViewW = projW;
        }

        // Add padding (fraction of extent + small base for tiny/single-node graphs)
        const paddedH = maxViewH * (1 + paddingPct) + 15;
        const paddedW = maxViewW * (1 + paddingPct) + 15;

        // Vertical FOV half-angle
        const vFovHalf = (camera.fov / 2) * (Math.PI / 180);
        // Horizontal FOV half-angle from aspect ratio
        const hFovHalf = Math.atan(Math.tan(vFovHalf) * camera.aspect);

        // Distance so each padded extent fits within its FOV half-angle
        const distForHeight = paddedH / Math.tan(vFovHalf);
        const distForWidth = paddedW / Math.tan(hFovHalf);
        const distance = Math.max(distForHeight, distForWidth);

        if (distance > 0 && isFinite(distance)) {
            // Place camera along its current forward direction at the computed distance
            const dir = camForward.clone().negate(); // camera looks down -z, so "away" is +z in cam space

            const newPos = {
                x: center.x + dir.x * distance,
                y: center.y + dir.y * distance,
                z: center.z + dir.z * distance,
            };

            fg.cameraPosition(
                newPos,
                { x: center.x, y: center.y, z: center.z },
                transitionDuration
            );
        }
    }, [graphData.nodes]);

    React.useImperativeHandle(ref, () => ({
        focusNode: (nodeId: string) => {
            const node = (graphData.nodes as any[]).find(n => n.id === nodeId);
            if (node && fgRef.current) {
                const distance = isMobile ? 120 : 100;
                const distRatio = 1 + distance / Math.hypot(node.x || 0, node.y || 0, node.z || 0);

                fgRef.current.cameraPosition(
                    { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio },
                    node,
                    2000
                );
                setPinnedItem({ type: 'node', data: node });
            }
        }
    }), [graphData, isMobile]);

    return (
        <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative', backgroundColor: '#0a0a0a', overflow: 'hidden' }}>
            <ForceGraph3D
                ref={fgRef}
                width={dimensions.width}
                height={dimensions.height}
                graphData={graphData}
                nodeLabel={(node: any) => getTooltipString(node, 'node')}
                linkLabel={(link: any) => getTooltipString(link, 'link')}
                nodeColor="color"
                linkColor="color"
                linkCurvature="curvature"
                onNodeClick={(node: any) => {
                    setPinnedItem({ type: 'node', data: node });
                    onNodeClick?.(node.id);
                }}
                onLinkClick={(link: any) => setPinnedItem({ type: 'link', data: link })}
                onBackgroundClick={() => {
                    setPinnedItem(null)
                    if (isMobile) {
                        zoomToFitCustom(300);
                    }
                }}
                nodeThreeObject={(node: any) => {
                    const group = new THREE.Group();
                    const size = isMobile ? 4.5 : 6;
                    const geometry = new THREE.SphereGeometry(size);
                    const material = new THREE.MeshLambertMaterial({
                        color: node.color,
                        transparent: true,
                        opacity: 0.9
                    });
                    const sphere = new THREE.Mesh(geometry, material);
                    group.add(sphere);

                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d');
                    if (context) {
                        const fontSize = 48;
                        context.font = `600 ${fontSize}px Inter, sans-serif`;
                        const textMetrics = context.measureText(node.name);
                        canvas.width = textMetrics.width + 40;
                        canvas.height = fontSize + 40;

                        context.fillStyle = 'rgba(15, 23, 42, 0.6)';
                        context.roundRect?.(0, 0, canvas.width, canvas.height, 10);
                        context.fill();

                        context.font = `600 ${fontSize}px Inter, sans-serif`;
                        context.fillStyle = '#f1f5f9';
                        context.textAlign = 'center';
                        context.textBaseline = 'middle';
                        context.fillText(node.name, canvas.width / 2, canvas.height / 2);

                        const texture = new THREE.CanvasTexture(canvas);
                        const spriteMaterial = new THREE.SpriteMaterial({ map: texture, transparent: true });
                        const sprite = new THREE.Sprite(spriteMaterial);
                        sprite.position.set(0, isMobile ? 9 : 12, 0);
                        sprite.scale.set(canvas.width / 12, canvas.height / 12, 1);
                        group.add(sprite);
                    }

                    return group;
                }}
                onEngineStop={() => {
                    if (containerRef.current && fgRef.current && !hasZoomedRef.current) {
                        zoomToFitCustom(500);
                        hasZoomedRef.current = true;
                    }
                }}
                cooldownTime={300}
                nodeThreeObjectExtend={false}
                linkWidth={1.5}
                backgroundColor="#0a052fff"
                showNavInfo={false}
            />
            {pinnedItem && (
                <div style={isMobile ? {
                    position: 'absolute',
                    left: '12px',
                    right: '12px',
                    bottom: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.98)',
                    padding: '16px',
                    borderRadius: '12px',
                    border: '1px solid #475569',
                    color: '#f8fafc',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.7)',
                    pointerEvents: 'auto',
                    zIndex: 1000,
                    backdropFilter: 'blur(8px)'
                } : {
                    position: 'absolute',
                    left: tooltipPos.x + 10,
                    top: tooltipPos.y + 10,
                    backgroundColor: 'rgba(15, 23, 42, 0.98)',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #475569',
                    color: '#f8fafc',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    pointerEvents: 'auto',
                    zIndex: 1000,
                    minWidth: '200px',
                    maxWidth: '300px',
                    backdropFilter: 'blur(8px)'
                }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div style={{ display: 'flex', justifyContent: 'end', alignItems: 'start', marginBottom: '8px' }}>
                         <button
                            onClick={() => setPinnedItem(null)}
                            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0 4px', fontSize: '14px' }}
                        >
                            ✕
                        </button>
                    </div>
                    {pinnedItem.type === 'node' ? (
                        <NodeTooltipContent node={pinnedItem.data} links={graphData.links} />
                    ) : (
                        <LinkTooltipContent link={pinnedItem.data} />
                    )}
                </div>
            )}
        </div>
    );
});

ForceGraph3DComponent.displayName = 'ForceGraph3DComponent';

export default ForceGraph3DComponent;

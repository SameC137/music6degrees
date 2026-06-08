'use client'
import React, { useMemo, useRef, useEffect, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import * as THREE from 'three';

const BackgroundNetwork = () => {
  const fgRef = useRef<any>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    setDimensions({
      width: window.innerWidth,
      height: window.innerHeight
    });

    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const data = useMemo(() => {
    const N = 120;
    const nodes = [...Array(N).keys()].map(i => ({ id: i }));
    const links = [...Array(N).keys()]
      .filter(id => id > 0)
      .map(id => ({
        source: id,
        target: Math.round(Math.random() * (id - 1))
      }));

    return { nodes, links };
  }, []);

  useEffect(() => {
    if (fgRef.current) {
      fgRef.current.controls().autoRotate = true;
      fgRef.current.controls().autoRotateSpeed = 0.5;
      fgRef.current.controls().enableZoom = false;
      fgRef.current.controls().enablePan = false;
      fgRef.current.controls().enableRotate = false;
    }
  }, []);

  return (
    <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
      <ForceGraph3D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
        enablePointerInteraction={false}
        nodeRelSize={1}
        nodeColor={() => '#ffffff'}
        nodeOpacity={0.2}
        linkColor={() => 'rgba(255,255,255,0.05)'}
        linkWidth={1.5}
        nodeThreeObject={(node) => {
          const group = new THREE.Group();
          const geometry = new THREE.SphereGeometry(6);
          const material = new THREE.MeshLambertMaterial({
            color: Math.random() > 0.5 ? '#6366f1' : '#FF00FF',
            transparent: true,
            opacity: 0.4
          });
          const sphere = new THREE.Mesh(geometry, material);
          group.add(sphere);
          return group;
        }}
        onEngineStop={() => {
          fgRef.current.zoomToFit(1000, 100);
        }}
      />
    </div>
  );
};
export default BackgroundNetwork;

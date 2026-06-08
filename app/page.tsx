'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import ArtistSearchBox from '@/components/AritstSearchBox';
import dynamic from 'next/dynamic';
import Navbar from '@/components/Navbar';
import Link from 'next/link';

const BackgroundNetwork = dynamic(() => import('@/components/BackgroundNetwork'), { ssr: false });
import { Network, Database, Info, Route, Search, MoveRight } from 'lucide-react';

export default function LandingPage() {
    const router = useRouter();
    const [sourceId, setSourceId] = useState<number | null>(null);
    const [targetId, setTargetId] = useState<number | null>(null);

    const handleMapPath = () => {
        if (sourceId && targetId) {
            router.push(`/3d-graph?source=${sourceId}&target=${targetId}`);
        }
    };

    return (
        <div className="relative min-h-screen bg-[#0a0a0a] text-white font-sans overflow-hidden">
            {/* Interactive 3D Background */}
            {/* <BackgroundNetwork /> */}

            {/* Hero Background Numeral */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden z-0">
                <span className="text-[60rem] font-extrabold leading-none opacity-10 blur-sm bg-gradient-to-b from-white/20 to-transparent bg-clip-text  transform -translate-y-12">
                    6
                </span>
            </div>

            <Navbar />

            {/* Main Content */}
            <main className="relative z-20 flex flex-col items-center justify-center min-h-screen px-6">
                <div className="w-full max-w-4xl flex flex-col items-center text-center">
                    <h1 className="text-6xl md:text-8xl font-bold tracking-tighter mb-16 text-white/90">
                        Degrees of <span className="text-white">Connection</span>
                    </h1>

                    <div className="w-full p-1.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xl p-3 flex flex-col md:flex-row items-stretch gap-2">
                        <div className="flex-1 flex items-center group">

                            <div className="flex-1 text-left text-black">
                                <ArtistSearchBox
                                    placeholder="Source Artist"
                                    onChange={(id) => setSourceId(id)}
                                    ariaLabel="source-artist-box"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-center ">
                            <MoveRight className="w-5 h-5 text-white/30 rotate-90 md:rotate-0" />
                        </div>

                        <div className="flex-1 flex items-center text-black">
                            <Search className="w-4 h-4 mr-4  transition-colors" />
                            {/* <div className="flex-1 "> */}
                            <ArtistSearchBox
                                placeholder="Target Artist"
                                onChange={(id) => setTargetId(id)}
                                ariaLabel="target-artist-box"
                            />
                            {/* </div> */}
                        </div>

                        <button
                            onClick={handleMapPath}
                            disabled={!sourceId || !targetId}
                            className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-indigo-500 transition-colors flex flex-row items-center justify-center gap-2">

                            Map Path
                            <Route className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="mt-8 flex flex-col gap-2 opacity-50">
                        <p className="text-xs font-medium">
                            Find the path between any two artists
                        </p>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="absolute bottom-0 left-0 w-full p-8 z-30 flex justify-between items-end pointer-events-none">
                <div className="flex flex-col items-end gap-6 pointer-events-auto">
                    <div className="flex items-center gap-3">
                        <span className="text-[10px] text-white/50 uppercase tracking-tighter">Powered by data from</span>
                        <a href='https://musicbrainz.org/'>
                            <div className="px-3 py-1.5 border border-white/10 rounded-md flex items-center gap-2 bg-white/5 grayscale opacity-70 hover:opacity-100 transition-all cursor-pointer">

                                <Database className="w-3 h-3" />
                                <span className="text-[11px] font-bold tracking-tight">MusicBrainz</span>
                         
                    </div>
                           </a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
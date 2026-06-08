'use client';
import React from 'react';
import Link from 'next/link';
import { Network } from 'lucide-react';

const Navbar = () => {
  return (
    <nav className="absolute top-0 left-0 w-full p-8 z-30 flex justify-between items-start pointer-events-none">
      <div className="flex flex-col gap-1 pointer-events-auto">
        <Link href="/" className="flex items-center gap-2 group cursor-pointer">
          <Network className="w-5 h-5 text-white/40 group-hover:text-white transition-colors" />
          <span className="font-bold tracking-[0.2em] uppercase text-xs">6 Degrees of Music</span>
        </Link>
      </div>
    </nav>
  );
};

export default Navbar;

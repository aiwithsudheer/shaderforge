import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface HeroPreviewOverlayProps {
  visible: boolean;
  onExportClick: () => void;
}

export const HeroPreviewOverlay: React.FC<HeroPreviewOverlayProps> = ({
  visible,
  onExportClick,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center px-6 text-center">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/35 backdrop-blur-md px-3.5 py-1 text-xs font-medium text-white/90 mb-5 shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
          Live Landing Page Hero Preview — Click canvas for shockwave
        </div>
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.65)]">
          Interfaces that feel
          <span className="block bg-gradient-to-r from-white via-indigo-200 to-cyan-200 bg-clip-text text-transparent">
            physically alive.
          </span>
        </h1>
        <p className="mt-4 text-sm sm:text-base text-white/80 max-w-lg mx-auto leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
          Pure 60fps WebGL2 GLSL shaders compiled into a zero-dependency snippet under 3 KB gzipped.
          Move your cursor or click anywhere to test interactivity.
        </p>
        <div className="pointer-events-auto mt-7 flex items-center justify-center gap-3">
          <button
            onClick={onExportClick}
            className="px-5 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:bg-zinc-200 transition shadow-xl flex items-center gap-2"
          >
            Ship This Background
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="px-4 py-2.5 rounded-full border border-white/20 bg-black/35 backdrop-blur-md text-xs font-mono text-white/90">
            0 dependencies • 60 FPS
          </span>
        </div>
      </div>
    </div>
  );
};

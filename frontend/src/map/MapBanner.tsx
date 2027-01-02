import type { ReactNode } from 'react';

// Instructions and actions while drawing on a map, centred at the top. The
// width keeps clear of the zoom buttons in the top right corner on both
// sides, so the banner stays centred.
export default function MapBanner({ children }: { children: ReactNode }) {
  return (
    <div className="absolute top-3 left-1/2 flex w-max max-w-[calc(100%-7rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-md border border-line bg-surface px-4 py-2.5 text-[13.5px]">
      {children}
    </div>
  );
}

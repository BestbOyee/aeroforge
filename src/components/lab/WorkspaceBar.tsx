'use client';

import Link from 'next/link';
import { House, PanelLeft, SlidersHorizontal, Wind } from 'lucide-react';
import type { MissionDefinition } from '@/engine/levels';

export default function WorkspaceBar({
  mission,
  sandbox,
  drawerActive,
  explorerOpen,
  onToggleDrawer,
  onToggleExplorer,
}: {
  mission: MissionDefinition;
  sandbox: boolean;
  drawerActive: boolean;
  explorerOpen: boolean;
  onToggleDrawer: () => void;
  onToggleExplorer: () => void;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-deck px-4 lg:px-5">
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 text-[13px] font-semibold tracking-[0.12em] text-ink transition-colors hover:text-signal"
      >
        <Wind className="h-4 w-4 text-signal" strokeWidth={1.8} />
        <span className="hidden sm:inline">AEROFORGE</span>
      </Link>

      <span className="hidden h-4 w-px bg-line sm:block" />

      <div className="min-w-0 flex-1">
        <div className="hidden items-baseline gap-2 sm:flex">
          <span className="truncate text-[13px] text-ink">{mission.title}</span>
          <span className="hidden shrink-0 text-[11px] text-ink-faint md:inline">
            {mission.eyebrow}
          </span>
          {sandbox && (
            <span className="shrink-0 text-[11px] text-amber">Sandbox</span>
          )}
        </div>
        {sandbox && (
          <span className="text-[11px] text-amber sm:hidden">Sandbox</span>
        )}
      </div>

      <Link
        href="/"
        aria-label="Back to course home"
        title="Back to course home"
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-line px-3 text-xs text-ink-dim transition-colors hover:border-ink-faint/40 hover:text-ink"
      >
        <House className="h-3.5 w-3.5" strokeWidth={1.8} />
        <span className="hidden sm:inline">Home</span>
      </Link>

      <button
        type="button"
        onClick={onToggleDrawer}
        aria-expanded={drawerActive}
        aria-controls="course-drawer"
        className={`flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs transition-colors ${
          drawerActive
            ? 'border-signal/35 bg-signal/10 text-signal'
            : 'border-line text-ink-dim hover:border-ink-faint/40 hover:text-ink'
        }`}
      >
        <PanelLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
        Lessons
      </button>

      <button
        type="button"
        onClick={onToggleExplorer}
        aria-pressed={explorerOpen}
        aria-controls="explorer-panel"
        className={`flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs transition-colors ${
          explorerOpen
            ? 'border-signal/35 bg-signal/10 text-signal'
            : 'border-line text-ink-dim hover:border-ink-faint/40 hover:text-ink'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.8} />
        Explorer
      </button>
    </header>
  );
}

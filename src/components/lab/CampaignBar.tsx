'use client';

import { BookOpen, Check, FlaskConical, Lock, Unlock, Wind } from 'lucide-react';
import type { MissionDefinition } from '@/engine/levels';

export default function CampaignBar({
  missions,
  activeId,
  clearedIds,
  sandbox,
  onSelect,
  onSandboxChange,
}: {
  missions: readonly MissionDefinition[];
  activeId: number;
  clearedIds: readonly number[];
  sandbox: boolean;
  onSelect: (missionId: number) => void;
  onSandboxChange: (sandbox: boolean) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-deck/85 px-3 py-2">
      <div
        role="tablist"
        aria-label="Campaign missions"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {missions.map((mission) => {
          const active = mission.id === activeId;
          const cleared = clearedIds.includes(mission.id);

          return (
            <button
              key={mission.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={mission.title}
              onClick={() => onSelect(mission.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                active
                  ? 'border-signal/45 bg-signal/10 text-signal'
                  : 'border-line/70 bg-void/40 text-ink-faint hover:border-line hover:text-ink-dim'
              }`}
            >
              <span className="text-[10px]">
                {String(mission.id).padStart(2, '0')}
              </span>
              <span
                className={`text-[9.5px] normal-case tracking-normal ${
                  active ? 'inline' : 'hidden xl:inline'
                }`}
              >
                {mission.title}
              </span>
              {cleared && (
                <Check className="h-3 w-3 text-signal" strokeWidth={2.2} />
              )}
            </button>
          );
        })}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div
          role="group"
          aria-label="Workspace mode"
          className="flex items-center rounded border border-line/80 bg-void/50 p-0.5"
        >
          <span className="flex items-center gap-1 rounded-[3px] bg-signal/10 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
            <Wind className="h-3 w-3" strokeWidth={1.7} />
            Lab
          </span>
          <button
            type="button"
            disabled
            title="Flight Test ships in Phase 3"
            className="flex cursor-not-allowed items-center gap-1 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint/70"
          >
            <FlaskConical className="h-3 w-3" strokeWidth={1.7} />
            Flight
            <span className="text-[7.5px] text-ink-faint/60">P3</span>
          </button>
          <button
            type="button"
            disabled
            title="Field Manual ships in Phase 4"
            className="flex cursor-not-allowed items-center gap-1 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint/70"
          >
            <BookOpen className="h-3 w-3" strokeWidth={1.7} />
            Manual
            <span className="text-[7.5px] text-ink-faint/60">P4</span>
          </button>
        </div>

        <button
          type="button"
          aria-pressed={sandbox}
          title="Unlock every control for free exploration. Sandbox sessions do not record mission progress."
          onClick={() => onSandboxChange(!sandbox)}
          className={`flex items-center gap-1.5 rounded border px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
            sandbox
              ? 'border-amber/40 bg-amber/10 text-amber'
              : 'border-line/80 bg-void/40 text-ink-faint hover:border-line hover:text-ink-dim'
          }`}
        >
          {sandbox ? (
            <Unlock className="h-3 w-3" strokeWidth={1.8} />
          ) : (
            <Lock className="h-3 w-3" strokeWidth={1.8} />
          )}
          {sandbox ? 'Sandbox on' : 'Unlock all'}
        </button>
      </div>
    </div>
  );
}

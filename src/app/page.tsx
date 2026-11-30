import { Wind } from 'lucide-react';
import TunnelLaboratory from '@/components/TunnelLaboratory';

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:min-h-0">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-deck/90 px-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-signal/35 bg-signal/10">
            <Wind className="h-4 w-4 text-signal" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-[0.16em] text-ink">
                AEROFORGE
              </span>
              <span className="font-mono text-[9px] tracking-[0.16em] text-ink-faint">
                v0.1.0
              </span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-ink-faint">
              Aerospace systems lab
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <span className="rounded border border-line bg-raised/60 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-ink-dim">
            TRACK 01 · AERODYNAMICS
          </span>
          <span className="rounded border border-signal/30 bg-signal/10 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-signal">
            PHASE 02
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-dim">
            Step 04 / Campaign
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_9px_rgba(70,227,194,0.8)]" />
        </div>
      </header>

      <TunnelLaboratory />

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-deck px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_8px_rgba(70,227,194,0.7)]" />
          Engine verified · 88 tests
        </div>
        <div className="hidden md:block">
          Next 16.4.6 · React 19.3.1 · PixiJS 8.23.0 · Tailwind 4.3.5 · KaTeX
          0.19.1
        </div>
        <div>Step 04 · guided campaign lab</div>
      </footer>
    </div>
  );
}

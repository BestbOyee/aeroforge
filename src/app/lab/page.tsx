import type { Metadata } from 'next';
import TunnelLaboratory from '@/components/TunnelLaboratory';

export const metadata: Metadata = {
  title: 'Lesson lab — AeroForge',
  description:
    'The AeroForge guided wind tunnel: one lesson step at a time, with full controls in Explorer.',
};

export default function LabPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-void lg:h-dvh lg:min-h-0">
      <TunnelLaboratory />
    </div>
  );
}

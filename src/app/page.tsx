import type { Metadata } from 'next';
import HomeScreen from '@/components/HomeScreen';

export const metadata: Metadata = {
  title: 'AeroForge — Learn how wings fly',
  description:
    'A guided, beginner-friendly wind-tunnel course. Change a wing, watch the air respond, then learn the equation behind it.',
};

export default function Page() {
  return <HomeScreen />;
}

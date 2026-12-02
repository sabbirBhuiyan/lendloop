import type { Metadata } from 'next';

import { IncomingView } from '@/features/loans/incoming-view';

export const metadata: Metadata = { title: 'Incoming requests' };

export default function IncomingPage() {
  return <IncomingView />;
}

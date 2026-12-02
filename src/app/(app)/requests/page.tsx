import type { Metadata } from 'next';

import { MyRequestsView } from '@/features/loans/my-requests-view';

export const metadata: Metadata = { title: 'My requests' };

export default function RequestsPage() {
  return <MyRequestsView />;
}

import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';
import { Red_Hat_Display, Red_Hat_Mono, Red_Hat_Text } from 'next/font/google';
import { Toaster } from 'sonner';

import { ConvexClientProvider } from '@/components/convex-client-provider';
import { clerkAppearance } from '@/lib/clerk-appearance';

import './globals.css';

const display = Red_Hat_Display({
  subsets: ['latin'],
  weight: ['600'],
  variable: '--font-red-hat-display',
});
const text = Red_Hat_Text({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-red-hat-text',
});
const mono = Red_Hat_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-red-hat-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  ),
  title: { default: 'LendLoop', template: '%s · LendLoop' },
  description:
    'Borrow what you need. Lend what you don’t. A neighbourhood tool library.',
  applicationName: 'LendLoop',
};

export const viewport: Viewport = {
  themeColor: '#f5f1ea',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${text.variable} ${mono.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance}>
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{
            style: {
              background: 'var(--color-ink)',
              color: 'var(--color-paper)',
              border: '1px solid var(--color-ink)',
              borderRadius: 'var(--radius-card)',
              fontFamily: 'var(--font-body)',
            },
          }}
        />
      </body>
    </html>
  );
}

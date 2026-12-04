import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata, Viewport } from 'next';
import { Red_Hat_Display, Red_Hat_Mono, Red_Hat_Text } from 'next/font/google';
import { Toaster } from 'sonner';

import { ConvexClientProvider } from '@/components/convex-client-provider';
import { clerkAppearance } from '@/lib/clerk-appearance';
import {
  AUTHOR,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from '@/lib/site';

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

// The social card and icons come from the file conventions beside this file
// (opengraph-image.png, twitter-image.png, icon.svg, apple-icon.png).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
  creator: AUTHOR.name,
  keywords: [
    'tool library',
    'tool lending',
    'borrow tools',
    'lend tools',
    'library of things',
    'neighbourhood sharing',
  ],
  category: 'lifestyle',
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_GB',
    url: '/',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  appleWebApp: { title: SITE_NAME, statusBarStyle: 'default' },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: '#f5f1ea',
  colorScheme: 'light',
  // Android: the on-screen keyboard shrinks the page instead of covering it,
  // so a bottom sheet and its buttons ride up above it. iOS ignores this;
  // the dialog handles it there (see useKeyboardInset).
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      // Smooth for in-page anchors only; Next turns it off for route changes.
      data-scroll-behavior="smooth"
      className={`${display.variable} ${text.variable} ${mono.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <ClerkProvider
          appearance={clerkAppearance}
          // In-app pages, so no link Clerk makes leads to its hosted ones.
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          afterSignOutUrl="/"
        >
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
        <Toaster
          position="bottom-right"
          // Above the phone tab bar when there is one (see globals.css).
          offset={{ bottom: 'calc(var(--bottom-chrome, 0px) + 24px)' }}
          mobileOffset={{ bottom: 'calc(var(--bottom-chrome, 0px) + 16px)' }}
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

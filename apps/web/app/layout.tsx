import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { InlineScript } from '@/components/inline-script';
import { getContactLinks } from '@/lib/contact-links';
import { siteUrl } from '@/lib/site';
import { getProfile } from '@/lib/profile';
import { getCurrentRole } from '@/lib/roles';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  const { pageTitle: title, pageDescription: description } = profile;

  return {
    metadataBase: new URL(siteUrl),
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      url: '/',
      siteName: profile.name,
      title,
      description,
    },
    twitter: { card: 'summary_large_image' },
    icons: {
      icon: [
        {
          url: '/favicon/favicon-16x16.png',
          sizes: '16x16',
          type: 'image/png',
        },
        {
          url: '/favicon/favicon-32x32.png',
          sizes: '32x32',
          type: 'image/png',
        },
      ],
      apple: '/favicon/apple-touch-icon.png',
    },
    manifest: '/favicon/site.webmanifest',
  };
}

export const viewport: Viewport = { colorScheme: 'dark light' };

// * Dark is the default, so the script only has to remove it for a saved light choice, before first paint.
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [profile, contactLinks, current] = await Promise.all([
    getProfile(),
    getContactLinks(),
    getCurrentRole(),
  ]);
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    jobTitle: current?.title,
    worksFor: current
      ? { '@type': 'Organization', name: current.organisation }
      : undefined,
    url: siteUrl,
    email: profile.email,
    sameAs: contactLinks
      .map(link => link.url)
      .filter(url => url.startsWith('https')),
  };

  return (
    <html
      lang="en"
      className={`dark ${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={themeScript} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // * Escaped, so that no text can close the script tag and start markup.
            // * node_modules/next/dist/docs/app/guides/json-ld.md
            __html: JSON.stringify(person).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

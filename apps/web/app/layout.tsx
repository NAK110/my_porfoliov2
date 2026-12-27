import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { InlineScript } from '@/components/inline-script';
import { getContactLinks } from '@/lib/contact-links';
import { site } from '@/lib/content';
import { getProfile } from '@/lib/profile';
import { getRoles } from '@/lib/roles';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  const { pageTitle: title, pageDescription: description } = profile;

  return {
    metadataBase: new URL(site.url),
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
  const [profile, contactLinks, roles] = await Promise.all([
    getProfile(),
    getContactLinks(),
    getRoles(),
  ]);
  // * The Owner's order settles which of two ongoing Roles is the current one.
  const current = roles.find(role => !role.endMonth);
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    jobTitle: current?.title,
    worksFor: current && {
      '@type': 'Organization',
      name: current.organisation,
    },
    url: site.url,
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }}
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

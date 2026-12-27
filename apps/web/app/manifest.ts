import type { MetadataRoute } from 'next';
import { getProfile } from '@/lib/profile';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { name } = await getProfile();

  return {
    name,
    // * A home screen has room for one word, so the family name stands for the whole.
    short_name: name.split(' ').at(-1),
    icons: [192, 512].map(size => ({
      src: `/favicon/android-chrome-${size}x${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
    })),
    theme_color: '#ffffff',
    background_color: '#ffffff',
    display: 'standalone',
  };
}

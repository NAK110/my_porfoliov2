import { ImageResponse } from 'next/og';
import { getProfile } from '@/lib/profile';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// * A static `alt` export could not read the Profile.
export async function generateImageMetadata() {
  const { name, headline } = await getProfile();
  return [{ id: 'profile', alt: `${name}, ${headline}`, size, contentType }];
}

export default async function Image() {
  const profile = await getProfile();

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 96,
        background: '#0a0a0a',
        color: '#fafafa',
      }}
    >
      <div style={{ fontSize: 80 }}>{profile.name}</div>
      <div style={{ fontSize: 36, color: '#a3a3a3', marginTop: 16 }}>
        {`${profile.headline}, ${profile.location}`}
      </div>
    </div>,
    size
  );
}

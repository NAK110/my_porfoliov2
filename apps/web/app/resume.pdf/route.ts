import { getProfile } from '@/lib/profile';

// * Keeps the address that has already been shared, while the file itself lives in R2.
export async function GET() {
  const { resume } = await getProfile();
  const file = await fetch(resume);
  if (!file.ok) {
    return new Response('The résumé is unavailable', { status: 502 });
  }
  return new Response(file.body, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': 'inline; filename="resume.pdf"',
    },
  });
}

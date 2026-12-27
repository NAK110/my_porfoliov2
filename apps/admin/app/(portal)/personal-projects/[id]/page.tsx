import { ProjectPage } from '@/app/personal-projects';

export default async function Page({
  params,
}: PageProps<'/personal-projects/[id]'>) {
  const { id } = await params;
  return <ProjectPage key={id} id={Number(id)} />;
}

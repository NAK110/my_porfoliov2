import { RolePage } from '@/app/roles';

export default async function Page({ params }: PageProps<'/roles/[id]'>) {
  const { id } = await params;
  return <RolePage key={id} id={Number(id)} />;
}

import { NewCompanyWorkPage } from '@/app/company-work';

export default async function Page({
  params,
}: PageProps<'/roles/[id]/company-work/new'>) {
  const { id } = await params;
  return <NewCompanyWorkPage key={id} roleId={Number(id)} />;
}

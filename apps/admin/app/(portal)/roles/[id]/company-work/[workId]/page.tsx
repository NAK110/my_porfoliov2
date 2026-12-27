import { CompanyWorkPage } from '@/app/company-work';

export default async function Page({
  params,
}: PageProps<'/roles/[id]/company-work/[workId]'>) {
  const { id, workId } = await params;
  return (
    <CompanyWorkPage key={workId} roleId={Number(id)} workId={Number(workId)} />
  );
}

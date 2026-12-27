import { cookies } from 'next/headers';
import { Shell } from './shell';

export default async function PortalLayout({ children }: LayoutProps<'/'>) {
  // * The sidebar stores whether it was collapsed in this cookie.
  const collapsed = (await cookies()).get('sidebar_state')?.value === 'false';

  return <Shell defaultOpen={!collapsed}>{children}</Shell>;
}

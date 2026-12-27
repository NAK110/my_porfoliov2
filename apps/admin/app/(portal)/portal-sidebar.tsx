'use client';

import {
  Award,
  Briefcase,
  FolderGit2,
  GraduationCap,
  Layers,
  LayoutList,
  Link2,
  User,
  Wrench,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { PortalLink } from '@/app/unsaved';

const groups = [
  {
    label: 'Page',
    pages: [
      { name: 'Profile', href: '/profile', icon: User },
      { name: 'Contact links', href: '/contact-links', icon: Link2 },
      { name: 'Sections', href: '/sections', icon: LayoutList },
    ],
  },
  {
    label: 'Work',
    pages: [
      { name: 'Roles', href: '/roles', icon: Briefcase },
      {
        name: 'Personal projects',
        href: '/personal-projects',
        icon: FolderGit2,
      },
    ],
  },
  {
    label: 'Skills',
    pages: [
      { name: 'Technologies', href: '/technologies', icon: Wrench },
      { name: 'Skill groups', href: '/skill-groups', icon: Layers },
    ],
  },
  {
    label: 'Learning',
    pages: [
      { name: 'Education', href: '/education', icon: GraduationCap },
      { name: 'Achievements', href: '/achievements', icon: Award },
    ],
  },
];

export function PortalSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center px-4 font-semibold group-data-[collapsible=icon]:hidden">
        Portal
      </SidebarHeader>
      <SidebarContent>
        {groups.map(group => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.pages.map(({ name, href, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={
                        pathname === href || pathname.startsWith(`${href}/`)
                      }
                      tooltip={name}
                      className="pointer-coarse:h-11"
                      // * The drawer would otherwise stay over the chosen page.
                      onClick={() => setOpenMobile(false)}
                      render={<PortalLink href={href} />}
                    >
                      <Icon />
                      <span>{name}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}

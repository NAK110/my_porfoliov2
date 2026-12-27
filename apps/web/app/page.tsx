import type { SectionKey } from '@portfolio/contracts';
import { cn } from 'cn';
import Image from 'next/image';
import { Fragment } from 'react';
import { SocialIcon } from '@/components/social-icon';
import { TechMarquee } from '@/components/tech-marquee';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getAchievements } from '@/lib/achievements';
import { getContactLinks } from '@/lib/contact-links';
import { dateName, periodName } from '@/lib/dates';
import { getEducation } from '@/lib/education';
import { getPersonalProjects } from '@/lib/personal-projects';
import { getProfile } from '@/lib/profile';
import { getRoles, periodOf } from '@/lib/roles';
import { getSections } from '@/lib/sections';
import { getSkills, getTechnologyStrip } from '@/lib/skills';

const rise = (index: number) => ({ animationDelay: `${index * 60}ms` });

// * Grows a link's touch area to 44px on touch screens. The negative margin keeps the layout unchanged.
const tap = 'pointer-coarse:-my-3 pointer-coarse:py-3';
const rowTap = 'pointer-coarse:-my-2.5 pointer-coarse:py-2.5';
const inlineTap = cn(tap, 'pointer-coarse:-mx-2.5 pointer-coarse:px-2.5');

function Section({
  id,
  title,
  href,
  logo,
  aside,
  order,
  children,
}: {
  id: string;
  title: string;
  href?: string;
  logo?: string;
  aside?: string;
  order: number;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="rise flex scroll-mt-12 flex-col gap-4"
      style={rise(order)}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h2 className="font-medium">
          {href ? (
            <a
              href={href}
              target="_blank"
              className={cn(
                'flex items-center gap-2 underline-offset-4 hover:underline',
                rowTap
              )}
            >
              {logo && (
                <Image
                  src={logo}
                  alt=""
                  width={20}
                  height={20}
                  className="rounded-sm"
                />
              )}
              {title}
            </a>
          ) : (
            title
          )}
        </h2>
        {aside && (
          <span className="text-sm text-muted-foreground">{aside}</span>
        )}
      </div>
      <Separator />
      {children}
    </section>
  );
}

function Row({
  title,
  href,
  logo,
  detail,
  period,
  children,
}: {
  title: string;
  href?: string;
  logo?: string;
  detail: string;
  period: string;
  children?: React.ReactNode;
}) {
  const label = (
    <>
      {logo && (
        // * White tile keeps a dark logo readable on the dark theme.
        <Image
          src={logo}
          alt=""
          width={20}
          height={20}
          className="rounded-sm bg-white"
        />
      )}
      {title}
    </>
  );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-col gap-x-4 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between">
        <h3>
          {href ? (
            <a
              href={href}
              target="_blank"
              className={cn(
                'flex items-center gap-2 underline-offset-4 hover:underline',
                rowTap
              )}
            >
              {label}
            </a>
          ) : (
            <span className="flex items-center gap-2">{label}</span>
          )}
        </h3>
        <span className="text-sm text-muted-foreground">{period}</span>
      </div>
      <p className="text-sm text-muted-foreground">{detail}</p>
      {children}
    </div>
  );
}

export default async function Home() {
  const [
    profile,
    contactLinks,
    sections,
    technologies,
    skills,
    roles,
    personalProjects,
    education,
    achievements,
  ] = await Promise.all([
    getProfile(),
    getContactLinks(),
    getSections(),
    getTechnologyStrip(),
    getSkills(),
    getRoles(),
    getPersonalProjects(),
    getEducation(),
    getAchievements(),
  ]);
  const rolesInFull = roles.filter(role => role.companyWork.length > 0);
  const otherRoles = roles.filter(role => role.companyWork.length === 0);
  // * Links are shared as `#delightech`, so the anchor is the organisation's name.
  const anchors = rolesInFull.map(role =>
    role.organisation.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')
  );
  const links = [
    {
      key: 'resume',
      kind: 'resume' as const,
      label: 'Résumé',
      href: '/resume.pdf',
    },
    {
      key: 'email',
      kind: 'email' as const,
      label: 'Email',
      href: `mailto:${profile.email}`,
    },
    // * Keyed by id, because the Owner may give two links the same label.
    ...contactLinks.map(({ id, label, url }) => ({
      key: id,
      kind: undefined,
      label,
      href: url,
    })),
  ];

  const render: Record<SectionKey, (order: number) => React.ReactNode> = {
    // * Two Roles at one organisation, as after a promotion, cannot share an anchor.
    'current-roles': order =>
      rolesInFull.map((role, index) => (
        <Section
          key={role.id}
          id={
            anchors.indexOf(anchors[index]!) === index
              ? anchors[index]!
              : `${anchors[index]}-${role.id}`
          }
          title={role.organisation}
          href={role.url ?? undefined}
          logo={role.logo ?? undefined}
          aside={`${role.title}, ${periodOf(role)}`}
          order={order}
        >
          {role.summary && <p className="text-sm">{role.summary}</p>}
          <div className="flex flex-col gap-8">
            {role.companyWork.map(item => (
              <div key={item.id} className="flex flex-col gap-3 text-sm">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="text-base">{item.name}</h3>
                    {item.links.length > 0 && (
                      <div className="flex gap-3 pointer-coarse:gap-5">
                        {item.links.map((link, position) => (
                          <a
                            key={position}
                            href={link.url}
                            target="_blank"
                            className={cn(
                              'text-muted-foreground underline underline-offset-4 hover:text-foreground',
                              inlineTap
                            )}
                          >
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-muted-foreground">{item.summary}</p>
                </div>
                {item.points.length > 0 && (
                  <ul className="flex list-disc flex-col gap-1 pl-4">
                    {item.points.map((point, position) => (
                      <li key={position}>
                        <span className="font-medium">{point.label}.</span>{' '}
                        {point.text}
                      </li>
                    ))}
                  </ul>
                )}
                {item.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.technologies.map(technology => (
                      <Badge key={technology.id} variant="secondary">
                        {technology.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )),
    'other-roles': order =>
      otherRoles.length > 0 && (
        <Section id="roles" title="Other roles" order={order}>
          {otherRoles.map(role => (
            <Row
              key={role.id}
              title={role.organisation}
              href={role.url ?? undefined}
              logo={role.logo ?? undefined}
              detail={role.title}
              period={periodOf(role)}
            >
              {role.summary && <p className="text-sm">{role.summary}</p>}
            </Row>
          ))}
        </Section>
      ),
    'personal-projects': order =>
      personalProjects.length > 0 && (
        <Section id="projects" title="Personal projects" order={order}>
          {personalProjects.map(project => (
            <div key={project.id} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3>{project.name}</h3>
                <div className="flex gap-3 text-sm pointer-coarse:gap-5">
                  {project.links.map((link, index) => (
                    <a
                      key={index}
                      href={link.url}
                      target="_blank"
                      aria-label={`${project.name}: ${link.label}`}
                      className={cn(
                        'text-muted-foreground underline underline-offset-4 hover:text-foreground',
                        inlineTap
                      )}
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{project.summary}</p>
            </div>
          ))}
        </Section>
      ),
    skills: order => (
      <Section id="skills" title="Skills" order={order}>
        <dl className="flex flex-col gap-3 text-sm">
          {skills.map(group => (
            <div key={group.id} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted-foreground">{group.name}</dt>
              <dd>{group.technologies.map(tech => tech.name).join(', ')}</dd>
            </div>
          ))}
        </dl>
      </Section>
    ),
    education: order =>
      education.length > 0 && (
        <Section id="education" title="Education" order={order}>
          {education.map(item => (
            <Row
              key={item.id}
              title={item.title}
              href={item.url ?? undefined}
              detail={item.institution}
              period={periodName(item.startDate, item.endDate)}
            />
          ))}
        </Section>
      ),
    achievements: order =>
      achievements.length > 0 && (
        <Section id="achievements" title="Achievements" order={order}>
          {achievements.map(item => (
            <Row
              key={item.id}
              title={item.title}
              href={item.url ?? undefined}
              detail={item.organisation}
              period={dateName(item.date)}
            />
          ))}
        </Section>
      ),
  };

  return (
    <>
      <ThemeToggle />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-14 px-6 py-16 sm:py-24">
        <header className="rise flex flex-col gap-5">
          <Image
            src={profile.portrait}
            alt={profile.name}
            width={72}
            height={72}
            preload
            className="size-18 rounded-full object-cover"
          />
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight">
              {profile.name}
            </h1>
            <p className="text-muted-foreground">
              {profile.headline}, {profile.location}
            </p>
          </div>
          <p className="text-lg leading-8 text-pretty">
            {profile.introduction}
          </p>
          <nav
            aria-label="Contact"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap max-sm:[&>:last-child:nth-child(odd)]:col-span-2"
          >
            {/* * A mailto link opens the mail app and would leave a blank tab behind, so it gets no target. */}
            {links.map(link => (
              <a
                key={link.key}
                href={link.href}
                target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'pointer-coarse:h-11'
                )}
              >
                <SocialIcon label={link.label} kind={link.kind} />
                {link.label}
              </a>
            ))}
          </nav>
        </header>

        <div className="rise" style={rise(1)}>
          <TechMarquee technologies={technologies} />
        </div>

        {/* * The animation delay follows the position, after the header and the strip. */}
        {sections.map((key, index) => (
          <Fragment key={key}>{render[key](index + 1)}</Fragment>
        ))}
      </main>
    </>
  );
}

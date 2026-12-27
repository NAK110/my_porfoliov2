export const site = {
  url: 'https://www.vathanakkosal.site',
};

export const personalProjects: {
  name: string;
  summary: string;
  links: { label: string; href: string }[];
}[] = [
  {
    name: 'Doomsday Countdown',
    summary:
      'Countdown for any event, shared or embedded as a link with no database or accounts. Built with Next.js, tested with Vitest and Playwright.',
    links: [
      { label: 'Live', href: 'https://countdown.vathanakkosal.site/' },
      { label: 'Code', href: 'https://github.com/NAK110/doomday-countdown' },
    ],
  },
  {
    name: 'E-invitation',
    summary:
      'Event invitation with an animated envelope, guest replies and a host page with CSV export. Built with Next.js, Prisma and PostgreSQL.',
    links: [{ label: 'Code', href: 'https://github.com/NAK110/e-invitation' }],
  },
  {
    name: 'Luxora',
    summary:
      'Product management app with role-based access, built with Laravel and React.',
    links: [
      { label: 'Code', href: 'https://github.com/NAK110/nak_products' },
      { label: 'Video', href: 'https://www.youtube.com/watch?v=GYvLeLIWc60' },
    ],
  },
  {
    name: 'CorpseHoarder',
    summary:
      'Godot game where you decide which spirits may reincarnate and which are impostors.',
    links: [
      { label: 'Play', href: 'https://nak110.itch.io/corpse-hoarder' },
      { label: 'Code', href: 'https://github.com/NAK110/CorpseHoarder' },
      { label: 'Video', href: 'https://www.youtube.com/watch?v=I3YNO2YVRb0' },
    ],
  },
  {
    name: 'NAK Scrum',
    summary:
      'Scrum tool where the Product Owner supplies work and the Scrum Master assigns it on a timeline.',
    links: [{ label: 'Code', href: 'https://github.com/NAK110/NAK_SCRUM' }],
  },
];

export const education = [
  {
    title: 'BSc in Computer Science',
    institution: 'Paragon International University',
    href: 'https://paragoniu.edu.kh/',
    period: 'Jan 2022 to Aug 2025',
  },
  {
    title: 'Advanced English Diploma, IELTS 7.0',
    institution: 'Australian Centre of Education',
    href: 'https://acecambodia.org/',
    period: '2018 to 2021',
  },
];

export const achievements = [
  {
    title: 'Seed funding, 5th Bandos Digital Startup Competition',
    organization:
      'National Incubation Center of Cambodia, with the SmartBox team',
    href: 'https://www.facebook.com/share/p/16zSjNxy5m/',
    date: '2024',
  },
];

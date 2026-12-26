export const site = {
  url: 'https://kosalvathanak.vercel.app',
  name: 'Kosal Vathanak',
  role: 'Full-Stack Developer',
  jobTitle: 'Full-Stack Developer',
  company: 'Delightech',
  companyUrl: 'https://delightech.com.kh',
  location: 'Phnom Penh, Cambodia',
  email: 'vathanak110@gmail.com',
  description:
    'Kosal Vathanak is a full-stack developer in Phnom Penh who builds APIs, dashboards, websites and payment flows, and keeps them running.',
  intro:
    "I'm a full-stack developer who works mostly in TypeScript. I take products from database to screen and keep the servers they run on healthy. My work covers lending systems, company websites, mobile backends, smart parcel lockers and games.",
};

export const socials = [
  { label: 'Résumé', href: '/resume.pdf' },
  { label: 'Email', href: `mailto:${site.email}` },
  { label: 'GitHub', href: 'https://github.com/NAK110' },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/kosal-vathanak-446230283/',
  },
  { label: 'Telegram', href: 'https://t.me/vathanakkosal' },
];

// ! Public page about employer work: describe what a product does, never its business rules or infrastructure.
export const companyWork = [
  {
    id: 'lead',
    name: 'Technical leadership',
    summary:
      'I lead a team of four developers, including me, that covers different parts of the product, from the mobile app to the chat system.',
    points: [
      {
        label: 'Team',
        text: 'Plan the work as Scrum Master, review code and build alongside the team.',
      },
      {
        label: 'Architecture',
        text: "Design how the company's systems fit together and manage its servers.",
      },
      {
        label: 'Operations',
        text: 'Take bug reports and improvement requests from the operations team and see them through.',
      },
      {
        label: 'Data',
        text: 'Work with the data team to connect our systems to their dashboards.',
      },
    ],
    stack: [],
  },
  {
    id: 'los',
    name: 'Loan origination system',
    summary:
      "The system a lender uses to handle a loan, from the borrower's application to the last repayment. I wrote most of the server side and led the screens that staff work in.",
    points: [
      {
        label: 'Money in and out',
        text: 'Connected ABA and Wing, so loans are paid out and repaid through the system.',
      },
      {
        label: 'Identity checks',
        text: 'Added online ID verification (eKYC, through CamDX) to confirm borrowers are who they say they are.',
      },
      {
        label: 'Reliable payouts',
        text: 'Redesigned Wing payouts to record each loan before the money is sent, so a failure does not lead to a second payment.',
      },
      {
        label: 'Speed',
        text: 'Fixed slow application lists, and cut the database work behind loan drafts by more than half.',
      },
      {
        label: 'Safety',
        text: 'Limited each staff member to the actions their role allows, and wrote automated tests that catch mistakes before release.',
      },
    ],
    stack: [
      'TypeScript',
      'Express',
      'Prisma',
      'MySQL',
      'Redis',
      'BullMQ',
      'React',
      'TanStack',
    ],
  },
  {
    id: 'web',
    name: 'Company websites and CMS',
    links: [
      { label: 'Delightech', href: 'https://delightech.com.kh' },
      { label: 'LuyLeun', href: 'https://luyleun.com' },
    ],
    shots: [
      {
        src: '/sites/delightech.jpg',
        alt: 'Home page of the Delightech website',
        href: 'https://delightech.com.kh',
      },
      {
        src: '/sites/luyleun.jpg',
        alt: 'Home page of the LuyLeun website',
        href: 'https://luyleun.com',
      },
    ],
    summary:
      'The public websites for Delightech and LuyLeun, in Khmer and English, and the tool staff use to update them. I built both.',
    points: [
      {
        label: 'Easy updates',
        text: 'Staff can change website content themselves, without a developer.',
      },
      {
        label: 'Fewer mistakes',
        text: 'Moved the websites and the editing tool into one codebase, where they share the same data rules.',
      },
      {
        label: 'Data protection',
        text: 'Set up automatic database backups that are test-restored, with each result reported to the team.',
      },
    ],
    stack: [
      'Next.js',
      'Express',
      'Prisma',
      'PostgreSQL',
      'Zod',
      'Docker',
      'AWS',
    ],
  },
  {
    id: 'ops',
    name: 'Company monitoring',
    summary:
      "A system that watches the company's servers and applications. I built it on my own.",
    points: [
      {
        label: 'Early warning',
        text: 'Sends the team a Telegram alert when a server or service has a problem.',
      },
      {
        label: 'Faster fixes',
        text: 'Keeps errors, speed and uptime records in one place, so the team can trace a problem to its cause.',
      },
    ],
    stack: ['Prometheus', 'Grafana', 'Elasticsearch', 'Kibana', 'Uptime Kuma'],
  },
];

export const otherRoles = [
  {
    organization: 'Bambii Coffee',
    logo: '/bambii.svg',
    role: 'Project Manager and Software Developer',
    period: 'Mar 2025 to May 2026',
    summary:
      "Mobile app and backend for a coffee shop's ordering and inventory, with ABA KHQR for seemless payment.",
  },
  {
    organization: 'SmartBox Cambodia',
    href: 'https://smartbox-cambodia.vercel.app/',
    logo: '/smartbox.png',
    role: 'Co-Founder and CTO',
    period: 'Nov 2023 to Jul 2026',
    summary:
      'IoT smart lockers for parcels: Laravel backend, MQTT, Telegram bot and microcontrollers on AWS.',
  },
];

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

export const skills = [
  {
    group: 'Frontend',
    items: [
      'React',
      'Next.js',
      'Nuxt',
      'TypeScript',
      'Tailwind CSS',
      'TanStack',
    ],
  },
  {
    group: 'Backend',
    items: [
      'Express',
      'Laravel',
      'Python',
      'Prisma',
      'MariaDB',
      'MySQL',
      'PostgreSQL',
      'Redis',
    ],
  },
  {
    group: 'Operations',
    items: [
      'AWS',
      'DigitalOcean',
      'Docker',
      'Prometheus',
      'Grafana',
      'Elasticsearch',
    ],
  },
  { group: 'Mobile', items: ['Flutter'] },
  { group: 'Hardware and games', items: ['Arduino', 'MQTT', 'Godot'] },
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

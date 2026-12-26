export const site = {
  url: 'https://kosalvathanak.vercel.app',
  name: 'Kosal Vathanak',
  role: 'Full-Stack Developer',
  jobTitle: 'Software Developer',
  company: 'Delightech',
  companyUrl: 'https://delightech.com.kh',
  location: 'Phnom Penh, Cambodia',
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  description:
    'Kosal Vathanak is a full-stack developer in Phnom Penh who builds APIs, dashboards, websites and payment flows, and keeps them running.',
  intro:
    'Full-stack developer working mostly in TypeScript. I build web systems end to end, from lending platforms and payment flows to company websites and internal tools, and I set up the deployment and monitoring that keep them running.',
};

export const socials = [
  { label: 'Résumé', href: '/resume.pdf' },
  ...(site.email ? [{ label: 'Email', href: `mailto:${site.email}` }] : []),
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
    id: 'los',
    name: 'Loan origination system',
    summary:
      'Takes a consumer loan from application through assessment, offer, disbursement and repayment.',
    points: [
      'Built REST APIs for borrowers, the public calculator and internal staff.',
      'Built the staff dashboard for review, approval, disbursement and collection.',
      'Added daily payment summaries and account exports to Excel and PDF.',
      'Enforced role-based access on every API route.',
    ],
    stack: [
      'TypeScript',
      'Express',
      'Prisma',
      'MariaDB',
      'Redis',
      'BullMQ',
      'React',
      'TanStack',
    ],
  },
  {
    id: 'web',
    name: 'Company websites and CMS',
    links: [{ label: 'LuyLeun', href: 'https://luyleun.com' }],
    summary:
      'The Delightech and LuyLeun websites in Khmer and English, and the content system that feeds them.',
    points: [
      'Moved the websites and the CMS into one monorepo with shared API contracts.',
      'Set up cloud deployment and database backups.',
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
      "Metrics, alerts, logs, traces and uptime checks for the company's services.",
    points: [
      "Set up monitoring across the company's servers.",
      'Built dashboards and alerts for finding the cause of an incident.',
    ],
    stack: ['Prometheus', 'Grafana', 'Elasticsearch', 'Kibana', 'Uptime Kuma'],
  },
  {
    id: 'more',
    name: 'Smaller work',
    summary: "Tools for colleagues and for other teams' applications.",
    points: [
      'Customer chat dashboard with handoff between AI and staff.',
      'Identity verification service used by other applications.',
    ],
    stack: ['Next.js', 'React', 'WebSocket', 'Express'],
  },
];

export const otherRoles = [
  {
    organization: 'Bambii Coffee',
    href: 'https://bambiicoffee.com/',
    logo: '/bambii.svg',
    role: 'Project Manager and Software Developer',
    period: 'Mar 2025 to May 2026',
    summary:
      "Mobile app and backend for a coffee shop's ordering and inventory, with ABA KHQR payment.",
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
    links: [],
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

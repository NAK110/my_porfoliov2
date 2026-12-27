import { FileText, Link, Mail } from 'lucide-react';
import { siGithub, siTelegram } from 'simple-icons';

// * Copied from simple-icons 13.21.0, later releases dropped the LinkedIn logo: https://simpleicons.org
const linkedin =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';

// * Picked by the address, since the Owner may label a link as they like.
const logos: Record<string, string> = {
  'github.com': siGithub.path,
  'linkedin.com': linkedin,
  't.me': siTelegram.path,
  'telegram.me': siTelegram.path,
};

function logoOf(href: string) {
  // * The résumé's address is a path on this site, which has no host of its own.
  if (!URL.canParse(href)) return undefined;
  return logos[new URL(href).hostname.replace(/^www\./, '')];
}

// * The links that come from the Profile are told apart by kind, since the Owner may use any label.
const profileIcons = { email: Mail, resume: FileText };

export function SocialIcon({
  href,
  kind,
}: {
  href: string;
  kind?: keyof typeof profileIcons;
}) {
  const logo = logoOf(href);
  if (logo) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="fill-current">
        <path d={logo} />
      </svg>
    );
  }

  const Icon = kind ? profileIcons[kind] : Link;
  return <Icon aria-hidden="true" />;
}

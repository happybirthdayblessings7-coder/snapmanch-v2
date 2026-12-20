import { Instagram, Youtube, Facebook, Globe, MessageCircle } from 'lucide-react';

export interface SocialLinks {
  link_instagram?: string | null;
  link_youtube?: string | null;
  link_facebook?: string | null;
  link_website?: string | null;
  link_whatsapp?: string | null;
}

function hrefFor(kind: keyof SocialLinks, raw: string): string {
  const v = raw.trim();
  if (!v) return '#';
  if (/^https?:\/\//i.test(v)) return v;
  if (kind === 'link_whatsapp') {
    const digits = v.replace(/[^\d]/g, '');
    return `https://wa.me/${digits}`;
  }
  if (kind === 'link_website') return `https://${v}`;
  return `https://${v.replace(/^@/, '')}`;
}

export const SOCIAL_FIELDS: { key: keyof SocialLinks; label: string; placeholder: string }[] = [
  { key: 'link_instagram', label: 'Instagram', placeholder: '@username or url' },
  { key: 'link_youtube', label: 'YouTube', placeholder: '@channel or url' },
  { key: 'link_facebook', label: 'Facebook', placeholder: 'page name or url' },
  { key: 'link_website', label: 'Website', placeholder: 'mysite.com' },
  { key: 'link_whatsapp', label: 'WhatsApp', placeholder: '919xxxxxxxxx' },
];

export default function SocialLinksRow({ links, className = '' }: { links: SocialLinks; className?: string }) {
  const entries = SOCIAL_FIELDS.filter((f) => (links[f.key] ?? '').trim());
  if (!entries.length) return null;
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      {entries.map((f) => {
        const value = (links[f.key] ?? '').trim();
        const common = 'p-2 rounded-full bg-slate-100 text-teal-800 hover:bg-teal-50 hover:text-teal-900 active:scale-90 transition';
        const icon = (() => {
          switch (f.key) {
            case 'link_instagram':
              return <Instagram className="w-4 h-4" />;
            case 'link_youtube':
              return <Youtube className="w-4 h-4" />;
            case 'link_facebook':
              return <Facebook className="w-4 h-4" />;
            case 'link_website':
              return <Globe className="w-4 h-4" />;
            default:
              return <MessageCircle className="w-4 h-4" />;
          }
        })();
        if (f.key === 'link_whatsapp' && !/^https?:/i.test(value)) {
          return (
            <a key={f.key} href={hrefFor(f.key, value)} target="_blank" rel="noopener noreferrer" aria-label={f.label} className={common} title={f.label}>
              {icon}
            </a>
          );
        }
        return (
          <a key={f.key} href={hrefFor(f.key, value)} target="_blank" rel="noopener noreferrer" aria-label={f.label} className={common} title={f.label}>
            {icon}
          </a>
        );
      })}
    </div>
  );
}

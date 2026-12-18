import { Facebook, Instagram, Linkedin, MessageCircle, Music2, Twitter, Youtube, type LucideIcon } from 'lucide-react';
import { siteConfig, type SocialLinks as SocialLinksConfig } from '@/config/site.config';
import { cn } from '@/lib/utils';

const icons: Record<keyof SocialLinksConfig, { icon: LucideIcon; label: string }> = {
  facebook: { icon: Facebook, label: 'Facebook' },
  instagram: { icon: Instagram, label: 'Instagram' },
  x: { icon: Twitter, label: 'X (Twitter)' },
  linkedin: { icon: Linkedin, label: 'LinkedIn' },
  youtube: { icon: Youtube, label: 'YouTube' },
  tiktok: { icon: Music2, label: 'TikTok' },
  whatsapp: { icon: MessageCircle, label: 'WhatsApp' },
};

/** Renders only the social links configured in `siteConfig.social`. */
export default function SocialLinks({ className }: { className?: string }) {
  const entries = (Object.keys(icons) as (keyof SocialLinksConfig)[]).filter(
    (key) => siteConfig.social[key],
  );
  if (!entries.length) return null;

  return (
    <div className={cn('flex items-center gap-3', className)}>
      {entries.map((key) => {
        const { icon: Icon, label } = icons[key];
        return (
          <a
            key={key}
            href={siteConfig.social[key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className="text-muted-foreground hover:text-primary transition-colors"
          >
            <Icon className="h-4 w-4" />
          </a>
        );
      })}
    </div>
  );
}

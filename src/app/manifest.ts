import type { MetadataRoute } from 'next';
import { iconMimeType, siteConfig } from '@/config/site.config';

function icon(src: string, sizes: string) {
  const type = iconMimeType(src);
  return { src, sizes: type === 'image/svg+xml' ? 'any' : sizes, type };
}

export default function manifest(): MetadataRoute.Manifest {
  const { icons } = siteConfig;
  return {
    name: siteConfig.name,
    short_name: siteConfig.shortName,
    description: siteConfig.description,
    start_url: '/',
    display: 'standalone',
    background_color: siteConfig.colors.background,
    theme_color: siteConfig.colors.primary,
    icons: [
      icon(icons.favicon, '48x48'),
      icon(icons.icon192, '192x192'),
      icon(icons.icon512, '512x512'),
      icon(icons.appleTouch, '180x180'),
    ],
  };
}

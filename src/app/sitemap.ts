import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site.config';
import { pageTitles } from '@/lib/flowers/pages';
import { occasions } from '@/lib/flowers/validation';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const staticPaths = [
    '',
    ...Object.keys(pageTitles).filter(p => !['checkout', 'tracking', 'flower-admin'].includes(p)),
    ...occasions.map(o => 'occasions/' + o.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')),
  ];

  let productSlugs: string[] = [];
  try {
    const products = await prisma.flowerProduct.findMany({
      where: { active: true },
      select: { slug: true },
      take: 500,
    });
    productSlugs = products.map(p => `flowers/${p.slug}`);
  } catch {
    /* Database may be unavailable during offline build */
  }

  return [...staticPaths, ...productSlugs].map(path => ({
    url: `${baseUrl}/${path}`,
    changeFrequency: 'weekly',
    priority: path ? (path.startsWith('flowers/') ? 0.8 : 0.7) : 1,
  }));
}

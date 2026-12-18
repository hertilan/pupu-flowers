import type { Metadata } from 'next';
import { ProductDetail } from '@/components/flowers/catalog';
import { prisma } from '@/lib/prisma';
import { siteConfig } from '@/config/site.config';
import { buildProductJsonLd } from '@/lib/flowers/seo';

type Props = { params: Promise<{ slug: string }> };

async function findProduct(slug: string) {
  try {
    return await prisma.flowerProduct.findFirst({
      where: { slug, active: true },
      select: { slug: true, name: true, description: true, image: true, price: true, stock: true, madeToOrder: true },
    });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await findProduct(slug);
  if (!product) {
    return { title: 'Flower details | Pupu Flowers' };
  }
  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const imageUrl = product.image.startsWith('http') ? product.image : `${baseUrl}${product.image}`;
  return {
    title: `${product.name} | Pupu Flowers`,
    description: product.description.slice(0, 160),
    alternates: { canonical: `/flowers/${product.slug}` },
    openGraph: {
      title: `${product.name} | Pupu Flowers`,
      description: product.description.slice(0, 160),
      images: [imageUrl],
      type: 'website',
    },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const product = await findProduct(slug);
  return (
    <>
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(buildProductJsonLd(product)) }}
        />
      )}
      <ProductDetail slug={slug} />
    </>
  );
}

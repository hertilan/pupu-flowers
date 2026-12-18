import { siteConfig } from '@/config/site.config';

export function buildFloristJsonLd() {
  const baseUrl = siteConfig.url.replace(/\/$/, '');
  const sameAs = Object.values(siteConfig.social).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Florist',
    name: siteConfig.name,
    description: siteConfig.description,
    url: baseUrl,
    image: `${baseUrl}/images/pupu-hero.webp`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Kigali',
      addressCountry: 'RW',
      ...(siteConfig.contact.address ? { streetAddress: siteConfig.contact.address } : {}),
    },
    ...(siteConfig.contact.phone ? { telephone: siteConfig.contact.phone } : {}),
    ...(siteConfig.contact.email ? { email: siteConfig.contact.email } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function buildProductJsonLd(
  product: {
    slug: string;
    name: string;
    description: string;
    image: string;
    price: number;
    stock: number;
    madeToOrder?: boolean;
  },
  baseUrl = siteConfig.url.replace(/\/$/, ''),
) {
  const imageUrl = product.image.startsWith('http') ? product.image : `${baseUrl}${product.image}`;
  const inStock = Boolean(product.madeToOrder || product.stock > 0);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: imageUrl,
    url: `${baseUrl}/flowers/${product.slug}`,
    brand: {
      '@type': 'Brand',
      name: siteConfig.name,
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'RWF',
      price: product.price,
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${baseUrl}/flowers/${product.slug}`,
    },
  };
}

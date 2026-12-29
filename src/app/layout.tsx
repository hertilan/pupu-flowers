import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppProviders } from '@/components/app-providers';
import { siteConfig } from '@/config/site.config';
import { buildThemeCss } from '@/lib/theme';
import { buildFloristJsonLd } from '@/lib/flowers/seo';
import '@/styles/globals.css';
import '@/styles/flowers.css';
import '@/styles/flower-pages.css';
export const metadata:Metadata={
  metadataBase:new URL(siteConfig.url), title:siteConfig.seo.title, description:siteConfig.description,
  keywords:[...siteConfig.seo.keywords], applicationName:siteConfig.name,
  alternates:{canonical:'./'},
  icons:{icon:siteConfig.icons.favicon, shortcut:siteConfig.icons.favicon, apple:siteConfig.icons.appleTouch}, manifest:'/manifest.webmanifest',
  openGraph:{title:siteConfig.seo.title,description:siteConfig.description,siteName:siteConfig.name,type:'website',images:['/images/pupu-hero.webp']},
};
export default function RootLayout({children}:{children:ReactNode}) {return <html lang="en" suppressHydrationWarning><head>
<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600&display=swap"/>
<style dangerouslySetInnerHTML={{__html:buildThemeCss()}}/>
<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(buildFloristJsonLd())}}/>
</head><body className="bg-background text-foreground" suppressHydrationWarning><AppProviders>{children}</AppProviders></body></html>;}

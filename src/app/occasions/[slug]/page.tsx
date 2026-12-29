import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Catalog } from '@/components/flowers/catalog';
import { occasions } from '@/lib/flowers/validation';
const slugify=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
export function generateStaticParams(){return occasions.map(o=>({slug:slugify(o)}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) { const {slug}=await params;return {title:`${occasions.find(o=>slugify(o)===slug)||'Flowers'} | Pupu Flowers`}; }
export default async function Page({params}:{params:Promise<{slug:string}>}) {const {slug}=await params;const occasion=occasions.find(o=>slugify(o)===slug);if(!occasion)notFound();return <Suspense fallback={<main className="flower-page" style={{ minHeight: '70vh' }} />}><Catalog occasion={occasion}/></Suspense>;}

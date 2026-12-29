import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { pageTitles } from '@/lib/flowers/pages';
import { ContentPage } from '@/components/flowers/content-pages';
import { Catalog } from '@/components/flowers/catalog';
import { Checkout, Tracking } from '@/components/flowers/checkout';
type Props={params:Promise<{flowerPage:string}>};
export async function generateMetadata({params}:Props) { const {flowerPage}=await params; return { title:`${pageTitles[flowerPage] || 'Page not found'} | Pupu Flowers`, description:`${pageTitles[flowerPage] || 'Flowers'} from Pupu Flowers in Kigali.`, ...(['checkout','tracking','flower-admin'].includes(flowerPage)?{robots:{index:false,follow:false}}:{}) }; }
export default async function Page({params}:Props) { const {flowerPage}=await params; if(flowerPage==='flower-admin') redirect('/dashboard/shop'); if(!pageTitles[flowerPage]) notFound(); return <Suspense fallback={<main className="flower-page" style={{ minHeight: '70vh' }} />}>{flowerPage==='shop'?<Catalog/>:flowerPage==='checkout'?<Checkout/>:flowerPage==='tracking'?<Tracking/>:<ContentPage page={flowerPage}/>}</Suspense>; }

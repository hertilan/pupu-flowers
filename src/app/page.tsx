import { Suspense } from 'react';
import Home from '@/components/flowers/home';
export default function Page() { return <Suspense fallback={<p className="shop-page">Loading flowers...</p>}><Home /></Suspense>; }

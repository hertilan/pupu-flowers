import { Suspense } from 'react';
import Home from '@/components/flowers/home';
export default function Page() { return <Suspense fallback={<main className="shop-page" style={{ minHeight: '70vh' }} />}><Home /></Suspense>; }

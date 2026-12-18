import { NextRequest, NextResponse } from 'next/server';
export function middleware(request:NextRequest) {
  if (!['GET','HEAD','OPTIONS'].includes(request.method)) {
    const origin=request.headers.get('origin');
    const allowed=[request.nextUrl.origin,process.env.NEXT_PUBLIC_APP_URL].filter(Boolean);
    if(origin && !allowed.includes(origin)) return NextResponse.json({error:'Invalid request origin'},{status:403});
  }
  return NextResponse.next();
}
export const config={matcher:'/api/:path*'};

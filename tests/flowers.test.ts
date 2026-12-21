import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { orderSchema, bookingSchema, subscriptionSchema, galleryItemSchema, promotionSchema, calculateDiscount, calculateTotal, validFutureDate, canTransition, productSchema } from '../src/lib/flowers/validation';
import { escapeCsvCell, toCsv } from '../src/lib/flowers/csv';
import { buildFloristJsonLd, buildProductJsonLd } from '../src/lib/flowers/seo';
import { readCart } from '../src/lib/flowers/types';
import { checkoutDraftSchema, serializeCartItems } from '../src/lib/flowers/cart';
import { evaluateRateLimit, resetRateLimitsForTest } from '../src/lib/rate-limit';
import { verifyHmacSha256Signature } from '../src/lib/flowers/payments/provider';
import { getActivePaymentProvider } from '../src/lib/flowers/payments/service';
const valid={requestKey:randomUUID(),items:[{productId:'rose',quantity:2}],buyerName:'Test Buyer',email:'test@example.com',phone:'+250780000000',recipientName:'Recipient',recipientPhone:'+250780000001',address:'Test street Kigali',zoneId:'zone',deliveryDate:new Date(Date.now()+86400000*3).toISOString().slice(0,10),gift:'Thank you',paymentMethod:'MANUAL'};
test('checkout rejects client-supplied prices, duplicate products, fractional and excessive quantities',()=>{
  assert.equal(orderSchema.safeParse(valid).success,true);
  assert.equal(orderSchema.safeParse({...valid,total:1}).success,false);
  assert.equal(orderSchema.safeParse({...valid,items:[...valid.items,...valid.items]}).success,false);
  for(const quantity of [-1,0,1.5,21,NaN]) assert.equal(orderSchema.safeParse({...valid,items:[{productId:'rose',quantity}]}).success,false);
  assert.equal(orderSchema.safeParse({...valid,paymentMethod:'PAID'}).success,false);
});
test('integer RWF totals use quantity and server delivery fee',()=>{assert.deepEqual(calculateTotal([{price:25000,quantity:2},{price:18000,quantity:1}],3000),{subtotal:68000,deliveryCharge:3000,total:71000});});
test('delivery dates use Kigali today and reject impossible or distant dates',()=>{const now=new Date('2026-12-14T23:00:00Z');assert.equal(validFutureDate('2026-12-15',now),false);assert.equal(validFutureDate('2026-12-16',now),true);assert.equal(validFutureDate('2027-02-30',now),false);assert.equal(validFutureDate('2029-01-01',now),false);});
test('terminal order states cannot be cancelled or reopened',()=>{assert.equal(canTransition('REQUESTED','CONFIRMED'),true);assert.equal(canTransition('REQUESTED','DELIVERED'),false);assert.equal(canTransition('CANCELLED','CANCELLED'),false);assert.equal(canTransition('DELIVERED','CANCELLED'),false);});
test('persisted cart rejects corrupt, duplicate and maliciously shaped data',()=>{assert.deepEqual(readCart(null),[]);assert.deepEqual(readCart([{productId:'rose',quantity:2,price:1},{productId:'rose',quantity:3},{productId:'x',quantity:Infinity},{productId:12,quantity:1}]),[{productId:'rose',quantity:2}]);});
test('catalogue validation rejects negative stock and unsafe image protocols',()=>{const product={slug:'rose',name:'Rose bouquet',description:'Fresh roses',image:'/images/pupu-blush.webp',price:25000,stock:2,occasions:[],active:true};assert.equal(productSchema.safeParse(product).success,true);assert.equal(productSchema.safeParse({...product,stock:-1}).success,false);assert.equal(productSchema.safeParse({...product,image:'javascript:alert(1)'}).success,false);});
test('server cart serialization clamps quantities, drops inactive/sold-out items, and computes subtotal',()=>{
  const result=serializeCartItems([
    {productId:'p1',quantity:10,wrap:'blush',presentation:'gift-boxed',product:{id:'p1',price:30000,stock:4,active:true}},
    {productId:'p2',quantity:2,wrap:'',presentation:'',product:{id:'p2',price:25000,stock:0,active:true}},
    {productId:'p3',quantity:1,wrap:'ivory',presentation:'signature',product:{id:'p3',price:20000,stock:5,active:false}},
  ]);
  assert.deepEqual(result,{items:[{productId:'p1',quantity:4,wrap:'blush',presentation:'gift-boxed'}],subtotal:120000,count:4});
});
test('checkout draft schema rejects unknown or sensitive payment fields',()=>{
  assert.equal(checkoutDraftSchema.safeParse({buyerName:'Aline',recipientMode:'gift',gift:'Happy birthday'}).success,true);
  assert.equal(checkoutDraftSchema.safeParse({buyerName:'Aline',cardNumber:'4242'}).success,false);
  assert.equal(checkoutDraftSchema.safeParse({total:0}).success,false);
});
test('rate limiter enforces window limits and resets after expiry',()=>{
  resetRateLimitsForTest();
  const base=1_000_000;
  assert.equal(evaluateRateLimit('login:1.2.3.4',2,60_000,base).allowed,true);
  assert.equal(evaluateRateLimit('login:1.2.3.4',2,60_000,base+1000).allowed,true);
  const blocked=evaluateRateLimit('login:1.2.3.4',2,60_000,base+2000);
  assert.equal(blocked.allowed,false);
  assert.ok(blocked.retryAfterSeconds>=58);
  assert.equal(evaluateRateLimit('login:1.2.3.4',2,60_000,base+61_000).allowed,true);
});
test('discount calculation handles percent, fixed, minimum order, and subtotal cap',()=>{
  assert.equal(calculateDiscount(50000,{type:'PERCENT',value:10,minOrderAmount:20000}),5000);
  assert.equal(calculateDiscount(15000,{type:'PERCENT',value:10,minOrderAmount:20000}),0);
  assert.equal(calculateDiscount(10000,{type:'FIXED',value:25000,minOrderAmount:0}),10000);
  assert.deepEqual(calculateTotal([{price:50000,quantity:1}],3000,5000),{subtotal:50000,deliveryCharge:3000,total:48000});
});
test('order schema normalizes optional promo code and madeToOrder items bypass zero-stock drop',()=>{
  const parsed=orderSchema.safeParse({...valid,promoCode:' pupu10 '});
  assert.equal(parsed.success,true);
  if(parsed.success) assert.equal(parsed.data.promoCode,'PUPU10');
  const cart=serializeCartItems([{productId:'m1',quantity:2,wrap:'ivory',presentation:'signature',product:{id:'m1',price:40000,stock:0,madeToOrder:true,active:true}}]);
  assert.deepEqual(cart,{items:[{productId:'m1',quantity:2,wrap:'ivory',presentation:'signature'}],subtotal:80000,count:2});
});
test('payment provider is unconfigured by default and webhook HMAC verification rejects tampered payloads',()=>{
  assert.equal(getActivePaymentProvider().isConfigured(),false);
  for(const method of ['MANUAL','MOMO','AIRTEL','CARD']) assert.equal(orderSchema.safeParse({...valid,paymentMethod:method}).success,true);
  const body='{"eventId":"evt_1","providerRef":"ref_1"}';
  const secret='test-webhook-secret-with-32-chars';
  const sig=createHmac('sha256',secret).update(body).digest('hex');
  assert.equal(verifyHmacSha256Signature(body,`sha256=${sig}`,secret),true);
  assert.equal(verifyHmacSha256Signature(`${body} `,`sha256=${sig}`,secret),false);
  assert.equal(verifyHmacSha256Signature(body,null,secret),false);
});
test('engagement schemas validate gallery image protocols, booking slots, and subscription plans',()=>{
  const future=new Date(Date.now()+86400000*4).toISOString().slice(0,10);
  assert.equal(bookingSchema.safeParse({name:'Aline',email:'aline@example.com',phone:'+250780000000',date:future,timeSlot:'Morning · 09:00–12:00',occasion:'Weddings',message:'Bridal bouquet consultation'}).success,true);
  assert.equal(subscriptionSchema.safeParse({email:'office@example.com',kind:'CORPORATE',planName:'Weekly Studio Refresh',frequency:'Weekly',message:'Reception flowers',active:true}).success,true);
  assert.equal(galleryItemSchema.safeParse({title:'Wedding Arch',category:'WEDDING',image:'/images/pupu-blush.webp',caption:'Kigali wedding',featured:true,published:true}).success,true);
  assert.equal(galleryItemSchema.safeParse({title:'Bad Image',category:'BOUQUET',image:'javascript:alert(1)'}).success,false);
});
test('promotion schema and CSV escaping enforce bounds and prevent formula injection',()=>{
  assert.equal(promotionSchema.safeParse({code:' pupu15 ',type:'PERCENT',value:15,minOrderAmount:10000,active:true}).success,true);
  assert.equal(promotionSchema.safeParse({code:'BAD',type:'PERCENT',value:120}).success,false);
  assert.equal(escapeCsvCell('=cmd()'),"'=cmd()");
  assert.equal(toCsv(['Code','Note'],[['PUPU10','Hello, "Kigali"']]),'Code,Note\r\nPUPU10,"Hello, ""Kigali"""');
});
test('SEO JSON-LD builders emit valid Florist and Product RWF schemas',()=>{
  const florist=buildFloristJsonLd();
  assert.equal(florist['@type'],'Florist');
  assert.equal(florist.address.addressCountry,'RW');
  const inStock=buildProductJsonLd({slug:'blush',name:'Blush Muse',description:'Roses',image:'/images/pupu-blush.webp',price:35000,stock:0,madeToOrder:true},'https://www.pupuflowers.com');
  assert.equal(inStock['@type'],'Product');
  assert.equal(inStock.offers.priceCurrency,'RWF');
  assert.equal(inStock.offers.availability,'https://schema.org/InStock');
  const outStock=buildProductJsonLd({slug:'blush',name:'Blush Muse',description:'Roses',image:'/images/pupu-blush.webp',price:35000,stock:0,madeToOrder:false},'https://www.pupuflowers.com');
  assert.equal(outStock.offers.availability,'https://schema.org/OutOfStock');
});
test('isAllowedOrigin permits same-origin and Vercel hostnames while blocking foreign origins',async()=>{
  const { isAllowedOrigin } = await import('../src/lib/origin');
  const prevVercel = process.env.VERCEL_URL;
  process.env.VERCEL_URL = 'pupu-flowers-preview.vercel.app';
  try {
    const sameReq = { url: 'https://pupu-flowers.vercel.app/api/shop/orders', nextUrl: { origin: 'https://pupu-flowers.vercel.app' }, headers: new Headers({ origin: 'https://pupu-flowers.vercel.app' }) } as never;
    const previewReq = { url: 'https://pupu-flowers.vercel.app/api/shop/orders', nextUrl: { origin: 'https://pupu-flowers.vercel.app' }, headers: new Headers({ origin: 'https://pupu-flowers-preview.vercel.app' }) } as never;
    const badReq = { url: 'https://pupu-flowers.vercel.app/api/shop/orders', nextUrl: { origin: 'https://pupu-flowers.vercel.app' }, headers: new Headers({ origin: 'https://evil.example' }) } as never;
    const noOriginReq = { url: 'https://pupu-flowers.vercel.app/api/shop/orders', nextUrl: { origin: 'https://pupu-flowers.vercel.app' }, headers: new Headers() } as never;
    assert.equal(isAllowedOrigin(sameReq, true), true);
    assert.equal(isAllowedOrigin(previewReq, true), true);
    assert.equal(isAllowedOrigin(badReq, true), false);
    assert.equal(isAllowedOrigin(noOriginReq, false), true);
    assert.equal(isAllowedOrigin(noOriginReq, true), false);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = prevVercel;
  }
});

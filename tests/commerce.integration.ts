import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
// Refuse to run against any database other than the dedicated local test instance.
if(process.env.DATABASE_URL !== 'postgresql://pupu_test@127.0.0.1:55439/pupu_test') throw new Error('Set DATABASE_URL to the dedicated localhost:55439/pupu_test database.');
process.env.MANUAL_ORDERING_ENABLED='true';
process.env.JWT_SECRET='isolated-test-secret-not-for-production-123456789';
const { prisma }=await import('../src/lib/prisma');
const { createOrder, changeOrderStatus }=await import('../src/lib/flowers/orders');
const { requireAuth }=await import('../src/lib/auth-middleware');
const { generateToken }=await import('../src/lib/jwt');
const { NextRequest }=await import('next/server');
const fixture=randomUUID();
const user=await prisma.user.create({data:{email:`${fixture}@example.test`,name:'Test Buyer',passwordHash:'test-only',isVerified:true}});
const zone=await prisma.deliveryZone.create({data:{name:fixture,charge:3000}});
const makeProduct=(stock:number)=>prisma.flowerProduct.create({data:{slug:randomUUID(),name:'Test roses',description:'Test only',descriptionRw:'',occasions:[],image:'/images/pupu-blush.webp',price:25000,stock,active:true}});
const request=(productId:string,quantity=1)=>({requestKey:randomUUID(),items:[{productId,quantity}],buyerName:'Test Buyer',email:user.email,phone:'+250780000000',recipientName:'Recipient',recipientPhone:'+250780000001',address:'Test street Kigali',zoneId:zone.id,deliveryDate:new Date(Date.now()+86400000*3).toISOString().slice(0,10),gift:'Thank you',paymentMethod:'MANUAL'});
test.after(async()=>{await prisma.$disconnect();});
test('simultaneous buyers cannot oversell the last arrangement',async()=>{
  const product=await makeProduct(1);
  const attempts=await Promise.allSettled([createOrder(user.id,request(product.id)),createOrder(user.id,request(product.id))]);
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await prisma.flowerProduct.findUniqueOrThrow({where:{id:product.id}})).stock,0);
  assert.equal(await prisma.flowerOrderItem.count({where:{productId:product.id}}),1);
});
test('replaying a request returns the same order and cancellation restores stock once',async()=>{
  const product=await makeProduct(5),input=request(product.id,2);
  const first=await createOrder(user.id,input),second=await createOrder(user.id,input);
  assert.equal(first.id,second.id);assert.equal(first.total,53000);assert.equal(first.paymentStatus,'UNPAID');
  assert.equal((await prisma.flowerProduct.findUniqueOrThrow({where:{id:product.id}})).stock,3);
  await assert.rejects(()=>createOrder(user.id,{...input,gift:'Changed message'}));
  await changeOrderStatus(first.id,'CANCELLED','Cancelled for test');
  await assert.rejects(()=>changeOrderStatus(first.id,'CANCELLED','Cancel again'));
  assert.equal((await prisma.flowerProduct.findUniqueOrThrow({where:{id:product.id}})).stock,5);
});
test('a failed multi-item order rolls back every stock change',async()=>{
  const a=await makeProduct(3),b=await makeProduct(0),input=request(a.id);
  await assert.rejects(()=>createOrder(user.id,{...input,items:[{productId:a.id,quantity:1},{productId:b.id,quantity:1}]}));
  assert.equal((await prisma.flowerProduct.findUniqueOrThrow({where:{id:a.id}})).stock,3);
  assert.equal(await prisma.flowerOrder.count({where:{userId:user.id,requestKey:input.requestKey}}),0);
});
test('live role overrides token role and idle sessions expire',async()=>{
  const token=generateToken({userId:user.id,email:user.email,role:'ADMIN'});
  const session=await prisma.session.create({data:{sessionToken:token,userId:user.id,expires:new Date(Date.now()+3600000)}});
  const req=new NextRequest('http://localhost/api/test',{headers:{Authorization:`Bearer ${token}`}});
  const result=await requireAuth(req,['ADMIN']);assert.equal(result.error?.status,403);
  await prisma.session.update({where:{id:session.id},data:{updatedAt:new Date(Date.now()-3600000)}});
  const expired=await requireAuth(req);assert.equal(expired.error?.status,401);
});
test('payment endpoint cannot accept frontend payment confirmation',async()=>{
  const { POST }=await import('../src/app/api/shop/payments/route');const response=await POST(new NextRequest('http://localhost/api/shop/payments',{method:'POST'}));assert.equal(response.status,503);
});
test('cookie-authenticated writes reject cross-site requests',async()=>{
  const token=generateToken({userId:user.id,email:user.email,role:'USER'});
  await prisma.session.create({data:{sessionToken:token,userId:user.id,expires:new Date(Date.now()+3600000)}});
  const bad=new NextRequest('http://localhost/api/test',{method:'POST',headers:{cookie:`pupu_session=${token}`,origin:'https://untrusted.example'}});
  assert.equal((await requireAuth(bad)).error?.status,403);
  const good=new NextRequest('http://localhost/api/test',{method:'POST',headers:{cookie:`pupu_session=${token}`,origin:'http://localhost'}});
  assert.equal((await requireAuth(good)).payload?.userId,user.id);
});

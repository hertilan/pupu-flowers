import { OrderTrackingDetail } from '@/components/flowers/checkout';

export const metadata = {
  title: 'Order Tracking | Pupu Flowers',
  robots: { index: false, follow: false },
};

export default async function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderTrackingDetail orderId={id} />;
}

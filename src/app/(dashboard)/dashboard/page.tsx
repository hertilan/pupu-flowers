'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Download, Flower2, PackageCheck, ShoppingBag, TrendingUp, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import StatCard from '@/components/dashboard/StatCard';
import { fetchAccess } from '@/lib/access-cache';
import { shopRequest } from '@/components/flowers/shop-context';
import { money } from '@/lib/flowers/types';
import { toCsv } from '@/lib/flowers/csv';

type ReportsPayload = {
  paidRevenue: number;
  paidOrders: number;
  requestedOrders: number;
  pendingBookings: number;
  lowStock: { name: string; stock: number }[];
  byZone: { zone: string; orders: number; revenue: number }[];
  byPaymentMethod: { method: string; orders: number; revenue: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  topOccasions: { occasion: string; count: number }[];
};

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DashboardPage() {
  const router = useRouter();
  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAccess()
      .then(access => {
        if (!active) return;
        if (!access) {
          router.push('/login?next=/dashboard');
          return;
        }
        shopRequest<ReportsPayload>('admin/reports')
          .then(data => { if (active) setReport(data); })
          .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load reports.'); })
          .finally(() => { if (active) setLoading(false); });
      })
      .catch(() => {
        if (active) router.push('/login?next=/dashboard');
      });
    return () => { active = false; };
  }, [router]);

  async function exportOrdersCsv() {
    const orders = await shopRequest<Record<string, unknown>[]>('admin/orders');
    const csv = toCsv(
      ['Order ID', 'Status', 'Payment Status', 'Method', 'Buyer', 'Email', 'Phone', 'Recipient', 'Zone', 'Delivery Date', 'Promo', 'Discount RWF', 'Total RWF', 'Created At'],
      orders.map(o => [o.id, o.status, o.paymentStatus, o.paymentMethod, o.buyerName, o.email, o.phone, o.recipientName, o.zoneName, o.deliveryDate, o.promoCode, o.discountAmount, o.total, o.createdAt]),
    );
    downloadCsv('pupu-orders.csv', csv);
  }

  async function exportSubscribersCsv() {
    const subs = await shopRequest<Record<string, unknown>[]>('admin/subscriptions');
    const csv = toCsv(
      ['Email', 'Kind', 'Plan', 'Frequency', 'Active', 'Message', 'Created At'],
      subs.map(s => [s.email, s.kind, s.planName, s.frequency, s.active, s.message, s.createdAt]),
    );
    downloadCsv('pupu-subscribers.csv', csv);
  }

  function exportSalesCsv() {
    const zones = report?.byZone ?? [];
    const csv = toCsv(
      ['Zone', 'Orders', 'Paid Revenue RWF'],
      zones.map(z => [z.zone, z.orders, z.revenue]),
    );
    downloadCsv('pupu-sales-by-zone.csv', csv);
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Pupu Flowers Overview</h1>
            <p className="text-muted-foreground mt-1">
              Live revenue, Kigali orders, inventory alerts, and storefront performance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/shop">
              <Button>
                <Flower2 className="mr-2 h-4 w-4" />
                Manage Shop & Orders
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => void exportOrdersCsv()} disabled={!report}>
              <Download className="mr-2 h-4 w-4" /> Orders CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportSalesCsv} disabled={!report}>
              <Download className="mr-2 h-4 w-4" /> Sales CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => void exportSubscribersCsv()} disabled={!report}>
              <Download className="mr-2 h-4 w-4" /> Subscribers CSV
            </Button>
          </div>
        </div>

        {error && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard
            title="Paid Revenue"
            value={loading ? '…' : money(report?.paidRevenue || 0)}
            icon={TrendingUp}
            change="Verified paid orders"
            changeType="positive"
          />
          <StatCard
            title="Paid Orders"
            value={loading ? '…' : String(report?.paidOrders ?? 0)}
            icon={PackageCheck}
            change="Confirmed & settled"
            changeType="neutral"
          />
          <StatCard
            title="Unconfirmed Requests"
            value={loading ? '…' : String(report?.requestedOrders ?? 0)}
            icon={ShoppingBag}
            change="Awaiting confirmation"
            changeType={(report?.requestedOrders ?? 0) > 0 ? 'negative' : 'neutral'}
          />
          <StatCard
            title="Pending Bookings"
            value={loading ? '…' : String(report?.pendingBookings ?? 0)}
            icon={Calendar}
            change="Event consultations"
            changeType="neutral"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-primary" />
                Low Stock Alerts
              </CardTitle>
              <CardDescription>Stocked bouquets with 5 or fewer units remaining</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : !report?.lowStock?.length ? (
                <p className="text-sm text-muted-foreground">All stocked bouquets are well-stocked.</p>
              ) : (
                <div className="space-y-2">
                  {report.lowStock.map(item => (
                    <div key={item.name} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
                      <span className="font-medium">{item.name}</span>
                      <Badge variant={item.stock === 0 ? 'destructive' : 'secondary'}>
                        {item.stock === 0 ? 'Sold out' : `${item.stock} left`}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Delivery Zone Performance</CardTitle>
              <CardDescription>Orders and paid revenue across Kigali zones</CardDescription>
            </CardHeader>
            <CardContent>
              {!report?.byZone?.length ? (
                <p className="text-sm text-muted-foreground">No zone order data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Zone</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2">Paid Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.byZone.map(z => (
                        <tr key={z.zone} className="border-b last:border-0">
                          <td className="py-2.5 pr-3 font-medium">{z.zone}</td>
                          <td className="py-2.5 pr-3">{z.orders}</td>
                          <td className="py-2.5">{money(z.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Popular Bouquets</CardTitle>
              <CardDescription>Top ordered arrangements</CardDescription>
            </CardHeader>
            <CardContent>
              {!report?.topProducts?.length ? (
                <p className="text-sm text-muted-foreground">No product order data yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Bouquet</th>
                        <th className="py-2 pr-3">Units</th>
                        <th className="py-2">Paid Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.topProducts.map(p => (
                        <tr key={p.name} className="border-b last:border-0">
                          <td className="py-2.5 pr-3 font-medium">{p.name}</td>
                          <td className="py-2.5 pr-3">{p.quantity}</td>
                          <td className="py-2.5">{money(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment Methods & Occasions</CardTitle>
              <CardDescription>Order breakdown by payment channel</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!report?.byPaymentMethod?.length ? (
                <p className="text-sm text-muted-foreground">No payment breakdown yet.</p>
              ) : (
                <div className="space-y-2">
                  {report.byPaymentMethod.map(m => (
                    <div key={m.method} className="flex items-center justify-between py-1.5 border-b last:border-0 text-sm">
                      <span className="font-medium">{m.method}</span>
                      <span className="text-muted-foreground">{m.orders} orders · {money(m.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
              {report?.topOccasions && report.topOccasions.length > 0 && (
                <div className="pt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Top Occasions</p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.topOccasions.map(o => (
                      <Badge key={o.occasion} variant="outline">{o.occasion} ({o.count})</Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

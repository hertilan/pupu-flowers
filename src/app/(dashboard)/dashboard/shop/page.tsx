'use client';

import { Suspense, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Eye, Image as ImageIcon, LayoutGrid, List, Minus, Plus, Search, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchAccess } from '@/lib/access-cache';
import { shopRequest } from '@/components/flowers/shop-context';
import { money } from '@/lib/flowers/types';
import { canTransition, occasions, type OrderStatus } from '@/lib/flowers/validation';

const STUDIO_IMAGES = [
  '/images/catalog/crimson-orchid-dome.jpg',
  '/images/catalog/blush-hatbox-roses.jpg',
  '/images/catalog/velvet-noir-roses.jpg',
  '/images/catalog/pink-ivory-noir-roses.jpg',
  '/images/catalog/crimson-ivory-heart-wrap.jpg',
  '/images/catalog/pure-white-wrap-roses.jpg',
  '/images/catalog/blush-silk-red-dome.jpg',
  '/images/catalog/eucalyptus-babys-breath-roses.jpg',
  '/images/catalog/frosted-blush-grand-roses.jpg',
  '/images/catalog/gypsophila-noir-roses.jpg',
  '/images/catalog/royal-crimson-hundred.jpg',
  '/images/catalog/hand-tied-classic-reds.jpg',
  '/images/catalog/golden-heart-rose-box.jpg',
  '/images/catalog/grand-crimson-sphere.jpg',
  '/images/catalog/white-orchid-noir-dome.jpg',
  '/images/catalog/midnight-silk-roses.jpg',
  '/images/catalog/gold-trimmed-noir-roses.jpg',
  '/images/catalog/lilac-cloud-white-roses.jpg',
  '/images/catalog/berry-blush-duo.jpg',
  '/images/catalog/pearl-orchid-grand-noir.jpg',
  '/images/catalog/peach-magenta-garden.jpg',
  '/images/catalog/peony-cotton-pastel-wrap.jpg',
];

type Row = Record<string, unknown> & { id: string };

const DEFAULT_ORDER_NOTES: Record<OrderStatus, string> = {
  REQUESTED: 'Order request received and queued for review.',
  CONFIRMED: 'Your order is confirmed and scheduled for our Kigali florists.',
  PREPARING: 'Our florists are hand-tying and conditioning your fresh bouquet.',
  DISPATCHED: 'Your flowers are out for delivery in Kigali.',
  DELIVERED: 'Your bouquet has been delivered. Thank you for choosing Pupu Flowers!',
  CANCELLED: 'This order has been cancelled.',
};

const TAB_META: Record<string, { title: string; subtitle: string; pageSize: number }> = {
  products: { title: 'Products', subtitle: 'Manage bouquets, RWF pricing, stock levels, and made-to-order arrangements.', pageSize: 12 },
  orders: { title: 'Orders', subtitle: 'Search Kigali orders, verify payment status, and post delivery updates.', pageSize: 10 },
  zones: { title: 'Delivery Zones', subtitle: 'Configure Kigali delivery zones and shipping charges.', pageSize: 10 },
  promotions: { title: 'Promo Codes', subtitle: 'Create percentage or fixed RWF discount codes and usage limits.', pageSize: 10 },
  gallery: { title: 'Gallery', subtitle: 'Publish floral and event photography for /gallery-reviews.', pageSize: 12 },
  bookings: { title: 'Bookings', subtitle: 'Review and confirm wedding and event consultation requests.', pageSize: 10 },
  reviews: { title: 'Reviews', subtitle: 'Moderate customer reviews before publishing.', pageSize: 10 },
  subscriptions: { title: 'Subscriptions', subtitle: 'View newsletter, home, and corporate flower subscription enquiries.', pageSize: 10 },
  articles: { title: 'Blog & Offers', subtitle: 'Publish editorial notes and seasonal offers.', pageSize: 10 },
};

const text = (row: Row, key: string) => String(row[key] ?? '');
const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function DashboardShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') || 'products';
  const tab = rawTab in TAB_META ? rawTab : 'products';

  const [tabData, setTabData] = useState<{ tab: string; rows: Row[] }>({ tab: '', rows: [] });
  const rows = tabData.tab === tab ? tabData.rows : [];

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState('');
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [managingOrder, setManagingOrder] = useState<Row | null>(null);
  const [deletingRow, setDeletingRow] = useState<Row | null>(null);
  const [version, setVersion] = useState(0);

  const [search, setSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setEditing(null);
    setManagingOrder(null);
    setDeletingRow(null);
    setUploadedImage('');
    setSelectedOccasions([]);
    setNotice('');
    setSearch('');
    setOrderStatusFilter('');
    setPage(1);
  }, [tab]);

  const openModal = (row: Row) => {
    setUploadedImage('');
    setSelectedOccasions(Array.isArray(row.occasions) ? (row.occasions as string[]) : []);
    setEditing(row);
  };

  useEffect(() => {
    let active = true;
    fetchAccess()
      .then(access => {
        if (active && !access) router.push('/login?next=/dashboard/shop');
      })
      .catch(() => {
        if (active) router.push('/login?next=/dashboard/shop');
      });
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    shopRequest<Row[]>(`admin/${tab}`)
      .then(data => {
        if (active && Array.isArray(data)) setTabData({ tab, rows: data });
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load records.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => { active = false; };
  }, [tab, version]);

  async function save(resource: string, id: string | undefined, data: unknown) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await shopRequest(`admin/${resource}`, { ...(id ? { id } : {}), data });
      setEditing(null);
      setManagingOrder(null);
      setUploadedImage('');
      toast.success('Saved successfully');
      setVersion(v => v + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deletingRow) return;
    setBusy(true);
    setError('');
    try {
      const res = await shopRequest<{ archived?: boolean; message?: string }>(`admin/${tab}`, { id: deletingRow.id }, 'DELETE');
      setDeletingRow(null);
      toast.success(res.archived ? (res.message || 'Archived.') : 'Deleted successfully');
      setVersion(v => v + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/shop/admin/upload', { method: 'POST', credentials: 'same-origin', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setUploadedImage(data.url);
      toast.success('Photo uploaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget));
    let data: Record<string, unknown> = { ...raw };
    let resource = tab;

    const chosenImage = uploadedImage || (editing ? text(editing, 'image') : '');
    if (tab === 'products') {
      if (!chosenImage) {
        setError('Please upload a bouquet photo or choose one from the gallery.');
        return;
      }
      const nameStr = String(raw.name || '');
      const slugVal = String(raw.slug || '').trim() || slugify(nameStr);
      data = {
        ...raw,
        slug: slugVal,
        image: chosenImage,
        price: Number(raw.price),
        madeToOrder: raw.madeToOrder === 'on',
        occasions: selectedOccasions,
        active: raw.active === 'on',
      };
      if (editing?.id) resource = 'product-details';
      else data.stock = Number(raw.stock);
    } else if (tab === 'zones') {
      data = { ...raw, charge: Number(raw.charge), active: raw.active === 'on' };
    } else if (tab === 'articles') {
      const titleStr = String(raw.title || '');
      const slugVal = String(raw.slug || '').trim() || slugify(titleStr);
      data = { ...raw, slug: slugVal, published: raw.published === 'on' };
    } else if (tab === 'promotions') {
      data = {
        code: String(raw.code || '').trim().toUpperCase(),
        type: raw.type,
        value: Number(raw.value),
        minOrderAmount: Number(raw.minOrderAmount || 0),
        maxUses: raw.maxUses ? Number(raw.maxUses) : null,
        expiresAt: raw.expiresAt ? new Date(String(raw.expiresAt)).toISOString() : null,
        active: raw.active === 'on',
      };
    } else if (tab === 'gallery') {
      if (!chosenImage) {
        setError('Please upload a photo or choose one from the gallery.');
        return;
      }
      data = {
        ...raw,
        image: chosenImage,
        featured: raw.featured === 'on',
        published: raw.published === 'on',
      };
    }
    void save(resource, editing?.id || undefined, data);
  }

  function field(name: string, label: string, type = 'text', required = true, overrideVal?: string) {
    return (
      <div key={name} className="space-y-1.5">
        <Label htmlFor={`field-${name}`}>{label}</Label>
        <Input
          id={`field-${name}`}
          name={name}
          type={type}
          required={required}
          defaultValue={overrideVal !== undefined ? overrideVal : editing ? text(editing, name) : ''}
          {...(type === 'number' ? { min: 0, step: 1 } : {})}
        />
      </div>
    );
  }

  const filteredRows = rows.filter(r => {
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      `${r.id} ${r.name ?? ''} ${r.title ?? ''} ${r.code ?? ''} ${r.buyerName ?? ''} ${r.email ?? ''} ${r.phone ?? ''} ${r.recipientName ?? ''} ${r.zoneName ?? ''} ${r.occasion ?? ''} ${r.category ?? ''}`
        .toLowerCase()
        .includes(q);
    const matchesStatus = tab !== 'orders' || !orderStatusFilter || r.status === orderStatusFilter;
    return matchesQ && matchesStatus;
  });

  const pageSize = TAB_META[tab].pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedRows = filteredRows.slice(startIndex, startIndex + pageSize);

  const supportsGrid = tab === 'products' || tab === 'gallery';
  const showGrid = supportsGrid && viewMode === 'grid';
  const creatable = ['products', 'zones', 'articles', 'promotions', 'gallery'].includes(tab);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{TAB_META[tab].title}</h1>
            <p className="text-muted-foreground mt-1">{TAB_META[tab].subtitle}</p>
          </div>
          {creatable && (
            <Button onClick={() => openModal({ id: '' })}>
              <Plus className="mr-2 h-4 w-4" />
              New {tab === 'zones' ? 'Zone' : tab === 'articles' ? 'Article' : tab === 'promotions' ? 'Promo' : tab === 'gallery' ? 'Gallery Image' : 'Bouquet'}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder={`Search ${TAB_META[tab].title.toLowerCase()}…`}
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            {tab === 'orders' && (
              <select
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={orderStatusFilter}
                onChange={e => { setOrderStatusFilter(e.target.value); setPage(1); }}
              >
                <option value="">All statuses</option>
                {(['REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED'] as const).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            )}
          </div>

          {supportsGrid && (
            <div className="flex items-center gap-1 rounded-md border p-1 bg-card">
              <Button
                type="button"
                size="sm"
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                className="h-8 px-2.5"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4 mr-1.5" /> Grid
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === 'table' ? 'default' : 'ghost'}
                className="h-8 px-2.5"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
              >
                <List className="h-4 w-4 mr-1.5" /> Table
              </Button>
            </div>
          )}
        </div>

        {error && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="pt-5 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}
        {notice && !error && (
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardContent className="pt-5 text-sm text-emerald-700 dark:text-emerald-400">{notice}</CardContent>
          </Card>
        )}

        {creatable && (
          <Dialog
            open={Boolean(editing)}
            onOpenChange={open => {
              if (!open) {
                setEditing(null);
                setUploadedImage('');
              }
            }}
          >
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing?.id ? 'Edit' : 'Create'} {TAB_META[tab].title.replace(/s$/, '')}</DialogTitle>
                <DialogDescription>Changes take effect immediately on the live storefront.</DialogDescription>
              </DialogHeader>
              {editing && (
                <form className="grid gap-4 md:grid-cols-2 pt-2" key={`${tab}-${editing.id}`} onSubmit={submit}>
                {tab === 'products' && (
                  <>
                    {field('name', 'Bouquet Name (English)')}
                    {field('nameRw', 'Bouquet Name (Kinyarwanda)', 'text', false)}
                    <div className="space-y-2 md:col-span-2">
                      <Label>Bouquet Photo</Label>
                      <div className="flex flex-wrap items-center gap-3 p-3 border rounded-md bg-muted/20">
                        {(uploadedImage || (editing && text(editing, 'image'))) ? (
                          <img
                            src={uploadedImage || text(editing, 'image')}
                            alt="Selected bouquet"
                            className="h-16 w-16 rounded-md object-cover border shrink-0"
                          />
                        ) : (
                          <div className="h-16 w-16 rounded-md border border-dashed flex items-center justify-center text-muted-foreground shrink-0">
                            <ImageIcon className="h-5 w-5" />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex items-center justify-center rounded-md border bg-background px-3 h-9 text-xs font-medium cursor-pointer hover:bg-muted">
                            <Upload className="h-3.5 w-3.5 mr-1.5" />
                            {uploading ? 'Uploading…' : 'Upload Photo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              disabled={uploading}
                              onChange={handleImageUpload}
                            />
                          </label>
                          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => setGalleryPickerOpen(true)}>
                            <ImageIcon className="h-3.5 w-3.5 mr-1.5" />
                            Choose in Gallery
                          </Button>
                        </div>
                      </div>
                    </div>
                    {field('price', 'Price in RWF', 'number')}
                    {!editing.id && field('stock', 'Initial stock', 'number')}
                    {editing.id && field('slug', 'URL slug (auto-generated if empty)', 'text', false)}
                    <div className="space-y-2 md:col-span-2">
                      <Label>Occasions (select all that apply)</Label>
                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 border rounded-md bg-muted/20">
                        {occasions.map(occ => {
                          const active = selectedOccasions.includes(occ);
                          return (
                            <button
                              key={occ}
                              type="button"
                              onClick={() =>
                                setSelectedOccasions(prev =>
                                  prev.includes(occ) ? prev.filter(o => o !== occ) : [...prev, occ],
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-xs border transition ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted border-border'}`}
                            >
                              {occ}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label>Description (English)</Label>
                      <textarea className="w-full min-h-[90px] rounded-md border bg-background p-3 text-sm" name="description" defaultValue={text(editing, 'description')} required />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label>Description (Kinyarwanda)</Label>
                      <textarea className="w-full min-h-[80px] rounded-md border bg-background p-3 text-sm" name="descriptionRw" defaultValue={text(editing, 'descriptionRw')} />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input name="madeToOrder" type="checkbox" defaultChecked={Boolean(editing.madeToOrder)} /> Made to order (allow ordering without unit stock)
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input name="active" type="checkbox" defaultChecked={editing.id ? Boolean(editing.active) : true} /> Publish product
                    </label>
                  </>
                )}

                {tab === 'zones' && (
                  <>
                    {field('name', 'Zone name')}
                    {field('charge', 'Delivery charge (RWF)', 'number')}
                    <label className="flex items-center gap-2 text-sm">
                      <input name="active" type="checkbox" defaultChecked={editing.active !== false} /> Active zone
                    </label>
                  </>
                )}

                {tab === 'articles' && (
                  <>
                    {field('title', 'Title (English)')}
                    {field('titleRw', 'Title (Kinyarwanda)', 'text', false)}
                    <div className="space-y-1.5">
                      <Label>Type</Label>
                      <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" name="kind" defaultValue={text(editing, 'kind') || 'BLOG'}>
                        <option value="BLOG">BLOG</option>
                        <option value="OFFER">OFFER</option>
                      </select>
                    </div>
                    {editing.id && field('slug', 'URL slug (auto-generated if empty)', 'text', false)}
                    <div className="space-y-1.5 md:col-span-2">
                      <Label>Body (English)</Label>
                      <textarea className="w-full min-h-[110px] rounded-md border bg-background p-3 text-sm" name="body" defaultValue={text(editing, 'body')} required />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label>Body (Kinyarwanda)</Label>
                      <textarea className="w-full min-h-[90px] rounded-md border bg-background p-3 text-sm" name="bodyRw" defaultValue={text(editing, 'bodyRw')} />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input name="published" type="checkbox" defaultChecked={Boolean(editing.published)} /> Publish
                    </label>
                  </>
                )}

                {tab === 'promotions' && (
                  <>
                    {field('code', 'Promo code (e.g. PUPU10)')}
                    <div className="space-y-1.5">
                      <Label>Discount type</Label>
                      <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" name="type" defaultValue={text(editing, 'type') || 'PERCENT'}>
                        <option value="PERCENT">PERCENT (%)</option>
                        <option value="FIXED">FIXED (RWF)</option>
                      </select>
                    </div>
                    {field('value', 'Discount value (% or RWF)', 'number')}
                    {field('minOrderAmount', 'Minimum subtotal (RWF)', 'number', false, editing.id ? text(editing, 'minOrderAmount') : '0')}
                    {field('maxUses', 'Max uses (empty = unlimited)', 'number', false)}
                    <div className="space-y-1.5">
                      <Label>Expiry date (optional)</Label>
                      <Input name="expiresAt" type="datetime-local" defaultValue={editing.expiresAt ? String(editing.expiresAt).slice(0, 16) : ''} />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input name="active" type="checkbox" defaultChecked={editing.active !== false} /> Active
                    </label>
                  </>
                )}

                {tab === 'gallery' && (
                  <>
                    {field('title', 'Title (English)')}
                    {field('titleRw', 'Title (Kinyarwanda)', 'text', false)}
                    <div className="space-y-1.5">
                      <Label>Category</Label>
                      <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" name="category" defaultValue={text(editing, 'category') || 'BOUQUET'}>
                        <option value="BOUQUET">BOUQUET</option>
                        <option value="WEDDING">WEDDING</option>
                        <option value="EVENT">EVENT</option>
                        <option value="CORPORATE">CORPORATE</option>
                      </select>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label>Gallery Photo</Label>
                      <div className="flex flex-wrap items-center gap-3 p-3 border rounded-md bg-muted/20">
                        {(uploadedImage || (editing && text(editing, 'image'))) ? (
                          <img
                            src={uploadedImage || text(editing, 'image')}
                            alt="Selected gallery photo"
                            className="h-16 w-16 rounded-md object-cover border shrink-0"
                          />
                        ) : (
                          <div className="h-16 w-16 rounded-md border border-dashed flex items-center justify-center text-muted-foreground shrink-0">
                            <ImageIcon className="h-5 w-5" />
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex items-center justify-center rounded-md border bg-background px-3 h-9 text-xs font-medium cursor-pointer hover:bg-muted">
                            <Upload className="h-3.5 w-3.5 mr-1.5" />
                            {uploading ? 'Uploading…' : 'Upload Photo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              disabled={uploading}
                              onChange={handleImageUpload}
                            />
                          </label>
                          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => setGalleryPickerOpen(true)}>
                            <ImageIcon className="h-3.5 w-3.5 mr-1.5" />
                            Choose in Gallery
                          </Button>
                        </div>
                      </div>
                    </div>
                    {field('caption', 'Caption (optional)', 'text', false)}
                    <label className="flex items-center gap-2 text-sm">
                      <input name="featured" type="checkbox" defaultChecked={Boolean(editing.featured)} /> Featured
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input name="published" type="checkbox" defaultChecked={editing.published !== false} /> Published
                    </label>
                  </>
                )}

                <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => { setEditing(null); setUploadedImage(''); }}>Cancel</Button>
                  <Button type="submit" disabled={busy || uploading}>{busy ? 'Saving…' : 'Save'}</Button>
                </div>
              </form>
              )}
            </DialogContent>
          </Dialog>
        )}

        <Dialog open={galleryPickerOpen} onOpenChange={setGalleryPickerOpen}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Choose Photo from Studio Gallery</DialogTitle>
              <DialogDescription>Select any existing Pupu Flowers arrangement photo.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {STUDIO_IMAGES.map(imgPath => {
                const activeImg = (uploadedImage || (editing ? text(editing, 'image') : '')) === imgPath;
                return (
                  <button
                    key={imgPath}
                    type="button"
                    onClick={() => {
                      setUploadedImage(imgPath);
                      setGalleryPickerOpen(false);
                    }}
                    className={`relative aspect-square rounded-md overflow-hidden border-2 transition ${activeImg ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/60'}`}
                  >
                    <img src={imgPath} alt="" className="h-full w-full object-cover" />
                  </button>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(managingOrder)} onOpenChange={open => { if (!open) setManagingOrder(null); }}>
          <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Order Details</DialogTitle>
              <DialogDescription>{managingOrder ? `${text(managingOrder, 'buyerName')} · ${text(managingOrder, 'deliveryDate')}` : ''}</DialogDescription>
            </DialogHeader>
            {managingOrder && (
              <div className="space-y-4 text-sm pt-2">
                <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-muted/30 border">
                  <div>
                    <p className="text-xs text-muted-foreground">Buyer</p>
                    <p className="font-medium">{text(managingOrder, 'buyerName')}</p>
                    <p className="text-xs text-muted-foreground">{text(managingOrder, 'email')} · {text(managingOrder, 'phone')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Recipient</p>
                    <p className="font-medium">{text(managingOrder, 'recipientName')}</p>
                    <p className="text-xs text-muted-foreground">{text(managingOrder, 'recipientPhone')}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Delivery</p>
                    <p>{text(managingOrder, 'zoneName')} · {text(managingOrder, 'address')}</p>
                  </div>
                  {Boolean(managingOrder.gift) && (
                    <div className="col-span-2">
                      <p className="text-xs text-muted-foreground">Gift Note</p>
                      <p className="italic">“{text(managingOrder, 'gift')}”</p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Items</p>
                  {Array.isArray(managingOrder.items) && managingOrder.items.map((i: { id: string; name: string; quantity: number; price?: number }) => (
                    <div key={i.id} className="flex justify-between py-1 border-b last:border-0">
                      <span>{i.name} × {i.quantity}</span>
                      {i.price ? <span className="font-medium">{money(i.price * i.quantity)}</span> : null}
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 font-semibold">
                    <span>Total ({text(managingOrder, 'paymentStatus')})</span>
                    <span>{money(Number(managingOrder.total))}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Payment Status</p>
                  <div className="flex flex-wrap gap-2">
                    {(['PAID', 'UNPAID', 'REFUNDED'] as const).map(ps => (
                      <Button
                        key={ps}
                        type="button"
                        size="sm"
                        variant={text(managingOrder, 'paymentStatus') === ps ? 'default' : 'outline'}
                        disabled={busy || text(managingOrder, 'paymentStatus') === ps}
                        onClick={() => void save('orders', managingOrder.id, { paymentStatus: ps })}
                      >
                        Mark {ps}
                      </Button>
                    ))}
                  </div>
                </div>

                <form
                  className="space-y-3 pt-3 border-t"
                  onSubmit={e => {
                    e.preventDefault();
                    const data = Object.fromEntries(new FormData(e.currentTarget));
                    void save('orders', managingOrder.id, data);
                  }}
                >
                  <div className="space-y-1.5">
                    <Label>Update Order Status</Label>
                    <select
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                      name="status"
                      required
                      defaultValue=""
                      onChange={e => {
                        const val = e.target.value as OrderStatus;
                        const input = e.currentTarget.form?.elements.namedItem('message') as HTMLInputElement | null;
                        if (input && DEFAULT_ORDER_NOTES[val]) input.value = DEFAULT_ORDER_NOTES[val];
                      }}
                    >
                      <option value="">Choose next status…</option>
                      {(['REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED'] as OrderStatus[])
                        .filter(s => canTransition(managingOrder.status as OrderStatus, s))
                        .map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Customer-visible update note</Label>
                    <Input name="message" placeholder="e.g. Bouquet is prepared and out for delivery" required minLength={3} maxLength={500} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setManagingOrder(null)}>Close</Button>
                    <Button type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update Order'}</Button>
                  </div>
                </form>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {busy && !rows.length ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>
        ) : !pagedRows.length ? (
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">No matching records.</CardContent>
          </Card>
        ) : showGrid ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {pagedRows.map(row => (
              <Card key={row.id} className="overflow-hidden flex flex-col">
                <div className="relative aspect-[4/3] bg-muted overflow-hidden">
                  <img
                    src={text(row, 'image')}
                    alt={text(row, 'name') || text(row, 'title')}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  <Badge
                    className="absolute top-2.5 right-2.5"
                    variant={(tab === 'products' ? row.active : row.published) ? 'default' : 'secondary'}
                  >
                    {tab === 'products'
                      ? (row.active ? 'Published' : 'Draft')
                      : (row.published ? text(row, 'category') : 'Draft')}
                  </Badge>
                </div>
                <CardContent className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <h3 className="font-semibold text-sm leading-snug line-clamp-1">
                      {text(row, 'name') || text(row, 'title')}
                    </h3>
                    {tab === 'products' ? (
                      <div className="flex items-center justify-between mt-1 text-xs">
                        <span className="font-semibold text-primary">{money(Number(row.price))}</span>
                        <span className="text-muted-foreground">
                          {row.madeToOrder ? 'Made to order' : `Stock: ${text(row, 'stock')}`}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{text(row, 'caption') || 'No caption'}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t">
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={() => openModal(row)}>
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        onClick={() => setDeletingRow(row)}
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {tab === 'products' && !row.madeToOrder && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          disabled={busy || Number(row.stock) <= 0}
                          onClick={() => void save('inventory', row.id, { delta: -1 })}
                          aria-label="Decrease stock by 1"
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          disabled={busy}
                          onClick={() => void save('inventory', row.id, { delta: 1 })}
                          aria-label="Increase stock by 1"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    {tab === 'products' && (<><th className="py-3 px-4">Bouquet</th><th className="py-3 px-4">Price</th><th className="py-3 px-4">Stock</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'gallery' && (<><th className="py-3 px-4">Image</th><th className="py-3 px-4">Category</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'orders' && (<><th className="py-3 px-4">Customer & Recipient</th><th className="py-3 px-4">Delivery</th><th className="py-3 px-4">Total & Payment</th><th className="py-3 px-4">Status</th><th className="py-3 px-4">Update</th></>)}
                    {tab === 'zones' && (<><th className="py-3 px-4">Zone Name</th><th className="py-3 px-4">Delivery Fee</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'promotions' && (<><th className="py-3 px-4">Code</th><th className="py-3 px-4">Discount</th><th className="py-3 px-4">Min Order</th><th className="py-3 px-4">Uses</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'bookings' && (<><th className="py-3 px-4">Client</th><th className="py-3 px-4">Date & Occasion</th><th className="py-3 px-4">Message</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'reviews' && (<><th className="py-3 px-4">Author</th><th className="py-3 px-4">Rating</th><th className="py-3 px-4">Review</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'subscriptions' && (<><th className="py-3 px-4">Email</th><th className="py-3 px-4">Type & Plan</th><th className="py-3 px-4">Message</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                    {tab === 'articles' && (<><th className="py-3 px-4">Title</th><th className="py-3 px-4">Type</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></>)}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map(row => (
                    <tr key={row.id} className="border-b last:border-0 hover:bg-muted/20">
                      {tab === 'products' && (
                        <>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img src={text(row, 'image')} alt={text(row, 'name')} className="h-10 w-10 rounded object-cover border shrink-0" />
                              <span className="font-medium">{text(row, 'name')}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium">{money(Number(row.price))}</td>
                          <td className="py-3 px-4">{row.madeToOrder ? 'Made to order' : text(row, 'stock')}</td>
                          <td className="py-3 px-4"><Badge variant={row.active ? 'default' : 'secondary'}>{row.active ? 'Published' : 'Draft'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!row.madeToOrder && (
                                <>
                                  <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={busy || Number(row.stock) <= 0} onClick={() => void save('inventory', row.id, { delta: -1 })}><Minus className="h-3 w-3" /></Button>
                                  <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={busy} onClick={() => void save('inventory', row.id, { delta: 1 })}><Plus className="h-3 w-3" /></Button>
                                </>
                              )}
                              <Button size="sm" variant="outline" className="h-7" onClick={() => openModal(row)}>Edit</Button>
                              <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'gallery' && (
                        <>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img src={text(row, 'image')} alt={text(row, 'title')} className="h-10 w-10 rounded object-cover border shrink-0" />
                              <div>
                                <div className="font-medium">{text(row, 'title')}</div>
                                <div className="text-xs text-muted-foreground">{text(row, 'caption')}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">{text(row, 'category')}</td>
                          <td className="py-3 px-4"><Badge variant={row.published ? 'default' : 'secondary'}>{row.published ? 'Published' : 'Draft'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => openModal(row)}>Edit</Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'orders' && (
                        <>
                          <td className="py-3 px-4">
                            <div className="font-medium">{text(row, 'buyerName')}</div>
                            <div className="text-xs text-muted-foreground">{text(row, 'email')} · {text(row, 'phone')}</div>
                            <div className="text-xs text-muted-foreground">To: {text(row, 'recipientName')} ({text(row, 'recipientPhone')})</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs font-medium">{text(row, 'zoneName')}</div>
                            <div className="text-xs text-muted-foreground">{text(row, 'deliveryDate')}</div>
                            <div className="text-xs text-muted-foreground max-w-[200px] truncate">{text(row, 'address')}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold">{money(Number(row.total))}</div>
                            <div className="text-xs text-muted-foreground">{text(row, 'paymentStatus')} · {text(row, 'paymentMethod')}</div>
                            {Boolean(row.promoCode) && <div className="text-xs text-primary">{text(row, 'promoCode')} (−{money(Number(row.discountAmount || 0))})</div>}
                          </td>
                          <td className="py-3 px-4"><Badge>{text(row, 'status')}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <Button size="sm" variant="outline" onClick={() => setManagingOrder(row)}>
                              <Eye className="h-3.5 w-3.5 mr-1.5" /> Manage
                            </Button>
                          </td>
                        </>
                      )}

                      {tab === 'zones' && (
                        <>
                          <td className="py-3 px-4 font-medium">{text(row, 'name')}</td>
                          <td className="py-3 px-4">{money(Number(row.charge))}</td>
                          <td className="py-3 px-4"><Badge variant={row.active ? 'default' : 'secondary'}>{row.active ? 'Active' : 'Inactive'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Edit</Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'promotions' && (
                        <>
                          <td className="py-3 px-4 font-mono font-semibold">{text(row, 'code')}</td>
                          <td className="py-3 px-4">{text(row, 'type') === 'PERCENT' ? `${text(row, 'value')}%` : money(Number(row.value))}</td>
                          <td className="py-3 px-4">{money(Number(row.minOrderAmount || 0))}</td>
                          <td className="py-3 px-4">{text(row, 'usedCount')}{row.maxUses ? ` / ${text(row, 'maxUses')}` : ''}</td>
                          <td className="py-3 px-4"><Badge variant={row.active ? 'default' : 'secondary'}>{row.active ? 'Active' : 'Inactive'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Edit</Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'bookings' && (
                        <>
                          <td className="py-3 px-4">
                            <div className="font-medium">{text(row, 'name')}</div>
                            <div className="text-xs text-muted-foreground">{text(row, 'email')} · {text(row, 'phone')}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div>{text(row, 'date')}{row.timeSlot ? ` · ${text(row, 'timeSlot')}` : ''}</div>
                            <div className="text-xs text-muted-foreground">{text(row, 'occasion')}</div>
                          </td>
                          <td className="py-3 px-4 text-xs max-w-[240px]">{text(row, 'message')}</td>
                          <td className="py-3 px-4"><Badge>{text(row, 'status')}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1">
                              {['CONFIRMED', 'COMPLETED', 'CANCELLED'].map(status => (
                                <Button key={status} size="sm" className="h-7 px-2 text-xs" variant={row.status === status ? 'default' : 'outline'} disabled={busy} onClick={() => void save('bookings', row.id, { status })}>
                                  {status}
                                </Button>
                              ))}
                              <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'reviews' && (
                        <>
                          <td className="py-3 px-4 font-medium">{text(row, 'name')}</td>
                          <td className="py-3 px-4">{text(row, 'rating')} / 5</td>
                          <td className="py-3 px-4 text-xs max-w-[300px]">{text(row, 'message')}</td>
                          <td className="py-3 px-4"><Badge variant={row.approved ? 'default' : 'secondary'}>{row.approved ? 'Approved' : 'Pending'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="outline" disabled={busy} onClick={() => void save('reviews', row.id, { approved: !row.approved })}>
                                {row.approved ? 'Unpublish' : 'Approve'}
                              </Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}

                      {tab === 'subscriptions' && (
                        <>
                          <td className="py-3 px-4 font-medium">{text(row, 'email')}</td>
                          <td className="py-3 px-4">{text(row, 'kind')}{row.planName ? ` · ${text(row, 'planName')}` : ''}{row.frequency ? ` (${text(row, 'frequency')})` : ''}</td>
                          <td className="py-3 px-4 text-xs max-w-[260px]">{text(row, 'message')}</td>
                          <td className="py-3 px-4"><Badge variant={row.active ? 'default' : 'secondary'}>{row.active ? 'Subscribed' : 'Unsubscribed'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                          </td>
                        </>
                      )}

                      {tab === 'articles' && (
                        <>
                          <td className="py-3 px-4 font-medium">{text(row, 'title')}</td>
                          <td className="py-3 px-4">{text(row, 'kind')}</td>
                          <td className="py-3 px-4"><Badge variant={row.published ? 'default' : 'secondary'}>{row.published ? 'Published' : 'Draft'}</Badge></td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Edit</Button>
                              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeletingRow(row)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {filteredRows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm text-muted-foreground">
            <span>
              Showing {startIndex + 1}–{Math.min(startIndex + pageSize, filteredRows.length)} of {filteredRows.length}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> Previous
              </Button>
              <span className="px-2 text-xs font-medium text-foreground">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
        <Dialog open={Boolean(deletingRow)} onOpenChange={open => { if (!open) setDeletingRow(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Delete {TAB_META[tab].title.replace(/s$/, '')}</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete{' '}
                <strong>
                  {deletingRow ? (text(deletingRow, 'name') || text(deletingRow, 'title') || text(deletingRow, 'code') || text(deletingRow, 'email') || deletingRow.id) : ''}
                </strong>
                ?{tab === 'products' ? ' Products with existing order history will be safely archived instead.' : ' This action cannot be undone.'}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setDeletingRow(null)}>Cancel</Button>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void confirmDelete()}>
                {busy ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}

export default function DashboardShopPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}>
      <DashboardShopContent />
    </Suspense>
  );
}

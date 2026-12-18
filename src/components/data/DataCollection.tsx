"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  LayoutGrid,
  List,
  Search,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type DataCollectionColumn<T> = {
  id: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  /** Plain-text value used when this column is included in a CSV export. */
  exportValue?: (row: T) => string | number | null | undefined;
  className?: string;
  headerClassName?: string;
};

export type DataCollectionPagination = {
  page: number;
  pageSize: number;
  total: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
};

export type DataCollectionTab = {
  value: string;
  label: string;
  count?: number;
};

type DataCollectionProps<T> = {
  data: T[];
  columns: DataCollectionColumn<T>[];
  getRowId: (row: T) => string;
  title?: string;
  description?: string;
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
  toolbar?: React.ReactNode;
  filters?: React.ReactNode;
  search?: {
    value: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
  };
  tabs?: {
    value: string;
    onValueChange: (value: string) => void;
    items: DataCollectionTab[];
  };
  pagination?: DataCollectionPagination;
  selection?: {
    selectedIds: string[];
    onSelectedIdsChange: (ids: string[]) => void;
    mode?: "single" | "multiple";
  };
  export?: {
    fileName: string;
    label?: string;
    rows?: T[];
  };
  cards?: {
    render: (row: T) => React.ReactNode;
    className?: string;
    defaultView?: "table" | "cards";
    value?: "table" | "cards";
    onValueChange?: (view: "table" | "cards") => void;
  };
};

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function DataCollection<T>({
  data,
  columns,
  getRowId,
  title,
  description,
  isLoading = false,
  emptyState = "No results found.",
  className,
  toolbar,
  filters,
  search,
  tabs,
  pagination,
  selection,
  export: exportOptions,
  cards,
}: DataCollectionProps<T>) {
  const [uncontrolledView, setUncontrolledView] = useState<"table" | "cards">(
    cards?.defaultView ?? "table"
  );
  const view = cards?.value ?? uncontrolledView;
  const selectedIds = selection?.selectedIds ?? [];
  const rowIds = useMemo(() => data.map(getRowId), [data, getRowId]);
  const allPageRowsSelected = rowIds.length > 0 && rowIds.every((id) => selectedIds.includes(id));

  const setView = (nextView: "table" | "cards") => {
    cards?.onValueChange?.(nextView);
    if (!cards?.value) setUncontrolledView(nextView);
  };

  const setRowSelected = (row: T, checked: boolean) => {
    if (!selection) return;
    const id = getRowId(row);
    const next = selection.mode === "single"
      ? checked ? [id] : []
      : checked
        ? [...new Set([...selectedIds, id])]
        : selectedIds.filter((selectedId) => selectedId !== id);
    selection.onSelectedIdsChange(next);
  };

  const setAllPageRowsSelected = (checked: boolean) => {
    if (!selection) return;
    if (selection.mode === "single") return;
    const next = checked
      ? [...new Set([...selectedIds, ...rowIds])]
      : selectedIds.filter((id) => !rowIds.includes(id));
    selection.onSelectedIdsChange(next);
  };

  const exportCsv = () => {
    if (!exportOptions) return;
    const rows = exportOptions.rows ?? data;
    const exportableColumns = columns.filter((column) => column.exportValue);
    const lines = [
      exportableColumns.map((column) => csvCell(column.header)).join(","),
      ...rows.map((row) =>
        exportableColumns
          .map((column) => csvCell(column.exportValue?.(row)))
          .join(",")
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportOptions.fileName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1;
  const pageNumbers = pagination
    ? Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
        const start = Math.max(1, Math.min(pagination.page - 2, totalPages - 4));
        return start + index;
      })
    : [];

  return (
    <section className={cn("space-y-4", className)}>
      {(title || description || toolbar) && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            {title && <h2 className="text-xl font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          {toolbar && <div className="flex shrink-0 items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {tabs && (
        <Tabs value={tabs.value} onValueChange={tabs.onValueChange}>
          <TabsList className="h-auto max-w-full justify-start overflow-x-auto">
            {tabs.items.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
                {tab.label}
                {tab.count !== undefined && (
                  <span className="text-xs text-muted-foreground">{tab.count}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {(search || filters || exportOptions || cards) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {search && (
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search.value}
                  onChange={(event) => search.onValueChange(event.target.value)}
                  placeholder={search.placeholder ?? "Search..."}
                  className="pl-9"
                />
              </div>
            )}
            {filters}
          </div>
          <div className="flex items-center gap-2">
            {exportOptions && (
              <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
                <Download className="mr-2 h-4 w-4" />
                {exportOptions.label ?? "Export CSV"}
              </Button>
            )}
            {cards && (
              <div className="flex rounded-md border bg-background p-1">
                <Button
                  type="button"
                  variant={view === "table" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-8 px-2"
                  onClick={() => setView("table")}
                  aria-label="Table view"
                >
                  <List className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant={view === "cards" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-8 px-2"
                  onClick={() => setView("cards")}
                  aria-label="Card view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">Loading…</div>
      ) : data.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">{emptyState}</div>
      ) : cards && view === "cards" ? (
        <div className={cn("grid grid-cols-1 gap-4 lg:grid-cols-2", cards.className)}>
          {data.map((row) => {
            const id = getRowId(row);
            return (
              <div key={id} className="relative">
                {selection && (
                  <Checkbox
                    checked={selectedIds.includes(id)}
                    onCheckedChange={(checked) => setRowSelected(row, checked === true)}
                    aria-label={`Select row ${id}`}
                    className="absolute right-4 top-4 z-10 bg-background"
                  />
                )}
                {cards.render(row)}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b">
                  {selection && (
                    <th className="w-12 px-4 py-3 text-left">
                      {selection.mode !== "single" && (
                        <Checkbox
                          checked={allPageRowsSelected}
                          onCheckedChange={(checked) => setAllPageRowsSelected(checked === true)}
                          aria-label="Select all rows on this page"
                        />
                      )}
                    </th>
                  )}
                  {columns.map((column) => (
                    <th key={column.id} className={cn("px-4 py-3 text-left font-medium", column.headerClassName)}>
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row) => {
                  const id = getRowId(row);
                  return (
                    <tr key={id} className="border-b last:border-0 hover:bg-muted/30">
                      {selection && (
                        <td className="px-4 py-3">
                          <Checkbox
                            checked={selectedIds.includes(id)}
                            onCheckedChange={(checked) => setRowSelected(row, checked === true)}
                            aria-label={`Select row ${id}`}
                          />
                        </td>
                      )}
                      {columns.map((column) => (
                        <td key={column.id} className={cn("px-4 py-3", column.className)}>
                          {column.cell(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination && (
        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {pagination.total ? (pagination.page - 1) * pagination.pageSize + 1 : 0} to {pagination.total
              ? Math.min(pagination.page * pagination.pageSize, pagination.total)
              : 0} of {pagination.total} {pagination.itemLabel ?? "entries"}
          </p>
          {totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" disabled={pagination.page === 1} onClick={() => pagination.onPageChange(1)} aria-label="First page">
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={pagination.page === 1} onClick={() => pagination.onPageChange(pagination.page - 1)} aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {pageNumbers.map((pageNumber) => (
                <Button key={pageNumber} type="button" variant="ghost" size="icon" className={pageNumber === pagination.page ? "h-8 w-8 border border-cyan-200 bg-cyan-50 text-cyan-700 hover:bg-cyan-100" : "h-8 w-8 text-muted-foreground"} onClick={() => pagination.onPageChange(pageNumber)} aria-current={pageNumber === pagination.page ? "page" : undefined}>
                  {pageNumber}
                </Button>
              ))}
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={pagination.page === totalPages} onClick={() => pagination.onPageChange(pagination.page + 1)} aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" disabled={pagination.page === totalPages} onClick={() => pagination.onPageChange(totalPages)} aria-label="Last page">
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}

import { ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface DashboardTableColumn<T> {
  key: keyof T;
  label: string;
  render?: (value: unknown, row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

interface DashboardTableProps<T> {
  columns: DashboardTableColumn<T>[];
  data: T[];
  rowKey: keyof T;
  onRowClick?: (row: T) => void;
  isEmpty?: boolean;
  emptyMessage?: string;
  isLoading?: boolean;
  loadingRows?: number;
}

export default function DashboardTable<T extends Record<string, unknown>>({
  columns,
  data,
  rowKey,
  onRowClick,
  isEmpty = false,
  emptyMessage = 'No data available',
  isLoading = false,
  loadingRows = 5,
}: DashboardTableProps<T>) {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={String(column.key)} className={cn('bg-secondary/50', column.headerClassName)}>
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: loadingRows }).map((_, index) => (
              <TableRow key={index}>
                {columns.map((column) => (
                  <TableCell key={String(column.key)} className={column.className}>
                    <div className="h-4 bg-secondary/30 rounded animate-pulse" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : isEmpty || data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row) => (
              <TableRow
                key={String(row[rowKey])}
                onClick={() => onRowClick?.(row)}
                className={cn(onRowClick && 'cursor-pointer hover:bg-secondary/50')}
              >
                {columns.map((column) => (
                  <TableCell key={String(column.key)} className={column.className}>
                    {column.render ? column.render(row[column.key] as unknown, row) : (row[column.key] as ReactNode)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

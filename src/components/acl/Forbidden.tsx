'use client';

export default function Forbidden() {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
      <p className="font-medium text-destructive">Access denied</p>
      <p className="mt-1 text-sm text-muted-foreground">
        You do not have permission to view this.
      </p>
    </div>
  );
}

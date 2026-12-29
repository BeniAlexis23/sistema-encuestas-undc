import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { statusLabels } from '@/lib/utils';
export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium',
        className,
      )}
      {...props}
    />
  );
}
export function StatusBadge({ status }: { status: keyof typeof statusLabels }) {
  return (
    <Badge
      className={
        {
          DRAFT: 'bg-amber-50 text-amber-800',
          OPEN: 'bg-emerald-50 text-emerald-800',
          CLOSED: 'bg-slate-100 text-slate-600',
          ARCHIVED: 'bg-stone-100 text-stone-600',
        }[status]
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {statusLabels[status]}
    </Badge>
  );
}

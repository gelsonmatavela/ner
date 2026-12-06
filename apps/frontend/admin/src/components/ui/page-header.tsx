import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  /** Uma linha a dizer o que esta pagina resolve. */
  description?: string;
  action?: ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-headline-small text-on-surface">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-body-medium text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

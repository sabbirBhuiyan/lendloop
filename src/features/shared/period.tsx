import { formatDate } from '@/lib/format';

/** A date range: the dates in the figure face, the joining word in the body face. */
export function Period({ start, end }: { start: string; end: string }) {
  if (start === end) return <span className="num">{formatDate(start)}</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="num">{formatDate(start)}</span> to{' '}
      <span className="num">{formatDate(end)}</span>
    </span>
  );
}

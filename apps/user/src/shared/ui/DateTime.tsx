import { formatDateTime } from '@/shared/ui/timezone';
export function DateTime({ value, timezone }: { value: string; timezone?: string }) {
  return (
    <time dateTime={value} title={value}>
      {formatDateTime(value, timezone || 'Asia/Seoul')}
    </time>
  );
}

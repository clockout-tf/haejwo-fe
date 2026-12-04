export function DateTime({ value, timezone }: { value: string; timezone?: string }) {
  return (
    <time dateTime={value} title={value}>
      {new Intl.DateTimeFormat('ko-KR', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone || 'Asia/Seoul',
      }).format(new Date(value))}
    </time>
  );
}

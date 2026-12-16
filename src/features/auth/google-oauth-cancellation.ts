export function cleanGoogleOAuthCancellationUrl(href: string): string | null {
  const url = new URL(href);
  if (url.searchParams.get('oauth') !== 'cancelled') return null;
  url.searchParams.delete('oauth');
  return `${url.pathname}${url.search}${url.hash}`;
}

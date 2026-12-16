import { call, resetApi } from '@/shared/api/client';
import type { LoginStart, Redirect } from '@/shared/api/generated/types';

export function requestGoogleLogin(
  requestedScopes: LoginStart['requested_scopes'],
  returnTo: string,
): Promise<Redirect> {
  resetApi({ clearSessionUserId: true });
  return call('startGoogleLogin', {
    body: { requested_scopes: requestedScopes, return_to: returnTo },
  });
}

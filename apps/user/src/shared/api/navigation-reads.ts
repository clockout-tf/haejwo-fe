import type { AxiosInstance, AxiosResponse } from 'axios';
import type { OperationId } from './generated/types';

type Read = [OperationId, Record<string, unknown>?, Record<string, string>?];
function initialReads(location: Location): Read[] {
  const params = new URLSearchParams(location.search);
  const dashboard: Read = ['getDashboard'];
  const settings: Read = ['getSettings'];
  switch (location.pathname.replace(/\/+$/, '')) {
    case '': {
      const view = params.get('view');
      const lists: Record<string, Read> = {
        history: ['listWorkflows', { limit: 20, projection: 'history' }],
        active: ['listWorkflows', { limit: 100 }],
        confirmations: ['listConfirmations'],
        library: ['listReceivedReports'],
        evidence: ['listEvidence'],
        absences: ['listAbsences', { limit: 100 }],
      };
      const list = view && Object.hasOwn(lists, view) ? lists[view] : undefined;
      return list ? [list, dashboard, settings] : [dashboard, settings];
    }
    case '/guide':
      return [settings];
    case '/admin': {
      const [account, team, company] = (sessionStorage.getItem(scopeKey) ?? '').split('/');
      if (account !== pin) return [dashboard];
      if ((params.get('view') === 'company' || !team) && company && uuid.test(company))
        return [dashboard, ['listCompanyMembers', { limit: 1000 }, { company_id: company }]];
      return team && uuid.test(team)
        ? [dashboard, ['listDictionaries', { limit: 100 }, { org_id: team }]]
        : [dashboard];
    }
    case '/review':
      return params.has('id')
        ? uuid.test(params.get('id') ?? '')
          ? [['getReview', undefined, { review_id: params.get('id') ?? '' }], dashboard]
          : [dashboard]
        : [dashboard, ['listClassificationRequests', { status: 'pending' }]];
    case '/mypage':
      return params.get('section') === 'connections'
        ? [['listIntegrations'], settings]
        : [settings];
    default:
      return [];
  }
}

// Identifier hints are scoped to this tab. Never persist response bodies.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const scopeKey = 'workspace-scope-pin';
export function rememberScopes(account: string, team?: string, company?: string): void {
  try {
    sessionStorage.setItem(scopeKey, [account, team, company].join('/'));
  } catch {
    return;
  }
}
export function discardNavigationReads(): void {
  reads.clear();
}
const pinKey = 'workspace-read-pin';
const reads = new Map<string, Promise<AxiosResponse<unknown> | undefined>>();
let pin = '';
let started = false;
export function rememberAccount(id: string): void {
  if (typeof window === 'undefined') return;
  if (id !== pin) reads.clear();
  try {
    if (id) sessionStorage.setItem(pinKey, id);
    else {
      sessionStorage.removeItem(pinKey);
      sessionStorage.removeItem(scopeKey);
    }
  } catch {
    return;
  }
}
export function prepareNavigation(
  http: AxiosInstance,
  route: (op: OperationId, path?: Record<string, string>) => string | undefined,
): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  let plans: Read[];
  try {
    pin = sessionStorage.getItem(pinKey) ?? '';
    plans = initialReads(window.location);
  } catch {
    return;
  }
  if (!uuid.test(pin)) return;
  for (const [op, params, path] of plans) {
    const url = route(op, path);
    if (!url) continue;
    const key = http.getUri({ url, params });
    reads.set(
      key,
      http
        .get<unknown>(url, { params, headers: { 'X-Haejwo-User': pin }, timeout: 1500 })
        .catch(() => undefined),
    );
  }
  window.setTimeout(() => reads.clear(), 1000);
}
export function takeNavigationRead(user: string, key: string) {
  if (!user || user !== pin) return;
  const pending = reads.get(key);
  reads.delete(key);
  return pending;
}

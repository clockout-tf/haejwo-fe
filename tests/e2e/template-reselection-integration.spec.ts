import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const project = process.env.E2E_PR139_PROJECT;
const composeFile = process.env.E2E_PR139_COMPOSE_FILE;
const authorState = process.env.E2E_AUTHOR_STATE;
test.skip(!project || !composeFile || !authorState, '격리 PR #139 DB와 작성자 세션 필요');
test.use({ storageState: authorState });

test('실제 백엔드의 대기 회차에 선택한 양식을 적용한다', async ({ page }) => {
  await page.goto('/');
  const docx = readFileSync('tests/fixtures/personal-template.docx').toString('base64');
  const setup = await page.evaluate(async (encoded) => {
    const me = await fetch('/api/v1/me');
    const user = (await me.json()).data;
    const headers = {
      'X-CSRF-Token': me.headers.get('x-csrf-token') || '',
      'X-Haejwo-User': user.id,
      'Idempotency-Key': crypto.randomUUID(),
    };
    const body = new FormData();
    body.set(
      'metadata',
      JSON.stringify({
        title: `예약 검증 ${crypto.randomUUID()}`,
        sections: ['요약'],
        'x-docx-mapping': {
          fields: [{ source: 'section', section_id: '요약', table: 1, row: 1, column: 1 }],
          repeats: [],
        },
      }),
    );
    body.set('markdown', new File(['보고서 작성 기준'], 'guide.md', { type: 'text/markdown' }));
    body.set(
      'docx',
      new File([Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))], 'template.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    );
    const createdTemplate = await fetch('/api/v1/templates/mine', {
      method: 'POST',
      headers,
      body,
    });
    if (!createdTemplate.ok) throw Error(`양식 생성 실패: ${createdTemplate.status}`);
    const template = (await createdTemplate.json()).data;
    const config = {
      frequency: 'daily',
      timezone: 'UTC',
      local_time: '09:00',
      period_rule: {},
      enabled: false,
      defaults: {
        template_id: template.id,
        recipients: [],
        input_source_ids: [],
        output_source_ids: [],
        input_modes: ['direct'],
      },
    };
    const createdSchedule = await fetch('/api/v1/schedules', {
      method: 'POST',
      headers: {
        ...headers,
        'Idempotency-Key': crypto.randomUUID(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config),
    });
    if (!createdSchedule.ok) throw Error(`일정 생성 실패: ${createdSchedule.status}`);
    const schedule = (await createdSchedule.json()).data;
    const dashboard = (await (await fetch('/api/v1/dashboard')).json()).data;
    const replacement = dashboard.templates.find((item: { id: string }) => item.id !== template.id);
    if (!replacement) throw Error('대체 양식이 없습니다');
    const disabled = await fetch(`/api/v1/templates/mine/${template.id}`, {
      method: 'PATCH',
      headers: {
        ...headers,
        'Idempotency-Key': crypto.randomUUID(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ enabled: false }),
    });
    if (!disabled.ok) throw Error(`양식 중지 실패: ${disabled.status}`);
    return { scheduleId: schedule.id as string, replacementId: replacement.id as string };
  }, docx);
  const seed = `import secrets, sys\nfrom datetime import timedelta\nfrom app.core.config import Config\nfrom app.platform.database.store import UnitOfWork,create_engine\ne=create_engine(Config(_env_file=None).database_url)\nwith e.begin() as c:\n u=UnitOfWork(c); u.add('schedule_occurrences',schedule_id=sys.argv[1],scheduled_at=u.timestamp-timedelta(minutes=1),timezone='UTC',period_start=u.timestamp-timedelta(days=1),period_end=u.timestamp-timedelta(minutes=1),registration_order=secrets.randbits(48),status='queued',schedule_version=1)\ne.dispose()`;
  execFileSync('docker', [
    'compose',
    '--project-name',
    project || '',
    '--env-file',
    '/dev/null',
    '-f',
    composeFile || '',
    'exec',
    '-T',
    'api',
    'python',
    '-c',
    seed,
    setup.scheduleId,
  ]);
  await page.goto('/mypage?section=report');
  const schedule = page.locator('.item').filter({ hasText: 'daily · 09:00 · UTC' }).last();
  await schedule.getByRole('button', { name: '일정 설정 / 회차' }).click();
  await schedule.getByRole('button', { name: '양식 다시 선택' }).click();
  const selection = schedule.getByRole('region', { name: '예약 양식 다시 선택' });
  await selection.getByLabel('사용할 양식').selectOption(setup.replacementId);
  await selection.getByLabel('예정·대기 중인 모든 회차에도 적용').check();
  const response = page.waitForResponse(
    (result) =>
      result.url().endsWith(`/api/v1/schedules/${setup.scheduleId}`) &&
      result.request().method() === 'PATCH',
  );
  await selection.getByRole('button', { name: '양식 변경' }).click();
  expect((await response).status()).toBe(200);
  await expect(
    schedule.getByText('기존 양식을 사용할 수 없어 이 회차의 양식을 다시 선택해야 합니다.'),
  ).toHaveCount(0);
});

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { OccurrenceList, Workflow } from '@/shared/api/generated/types';
import { assertVirtualActor } from './report-isolation';
import { actor, until } from './support/actor';
import { assertIsolatedApiContainer, type DockerApiContainer } from './support/docker-isolation';
import { verifyIsolatedServer } from './support/isolation';

const project = process.env.E2E_BACKEND_PROJECT;
const composeFile = process.env.E2E_BACKEND_COMPOSE_FILE;
const authorState = process.env.E2E_AUTHOR_STATE;
const runId = process.env.HAEJWO_E2E_RUN_ID;
test.skip(!project || !composeFile || !authorState, '격리된 backend와 작성자 세션 필요');
test.use({ storageState: authorState });

function isolatedApiContainer(projectName: string, composePath: string, expectedRunId: string) {
  if (projectName !== `${expectedRunId}-api`) {
    throw new Error('Docker 프로젝트가 현재 격리 실행 ID와 일치하지 않습니다.');
  }

  const containerId = execFileSync(
    'docker',
    [
      'compose',
      '--project-name',
      projectName,
      '--env-file',
      '/dev/null',
      '-f',
      composePath,
      'ps',
      '-q',
      'api',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  if (!/^[a-f0-9]{12,64}$/i.test(containerId)) {
    throw new Error('격리 API 컨테이너를 하나로 특정하지 못했습니다.');
  }

  const container = JSON.parse(
    execFileSync('docker', ['inspect', containerId, '--format', '{{json .}}'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  ) as DockerApiContainer;
  assertIsolatedApiContainer(container, containerId, projectName, expectedRunId);

  return containerId;
}

/**
 * 양식을 다시 고르면 대기 회차가 실제 업무로 시작될 수 있다.
 * 작성자 활성 슬롯을 다음 시나리오에 넘기지 않도록 남은 회차를 취소하고, 이미 시작된 업무는 종료한다.
 */
async function releaseScheduleOccurrences(storageState: string, scheduleId: string) {
  const author = await actor(storageState, 'author');
  try {
    await until(
      async () => {
        const { items } = await author.call<OccurrenceList>(
          'GET',
          `/schedules/${scheduleId}/occurrences`,
        );
        let settled = true;
        for (const occurrence of items) {
          if (occurrence.status === 'queued' || occurrence.status === 'scheduled') {
            // 취소와 회차 시작이 겹치면 다음 조회에서 시작된 업무로 다시 정리한다.
            await author.call('POST', `/occurrences/${occurrence.id}/cancel`, {}).catch(() => {});
            settled = false;
          } else if (occurrence.status === 'started' && occurrence.workflow_id) {
            const workflow = await author.call<Workflow>(
              'GET',
              `/workflows/${occurrence.workflow_id}`,
            );
            if (workflow.active_run_id) {
              await author.call('POST', `/runs/${workflow.active_run_id}/end`, {});
              settled = false;
            }
          }
        }
        return settled;
      },
      '예약 회차 정리',
      30_000,
    );
  } finally {
    await author.dispose();
  }
}

test('실제 백엔드의 대기 회차에 선택한 양식을 적용한다', async ({ page }) => {
  const baseUrl = process.env.E2E_BASE_URL || '';
  const verifiedBase = await verifyIsolatedServer(baseUrl, runId);
  const identity = await page.request.get(`${verifiedBase}/api/v1/me`, { maxRedirects: 0 });
  expect(identity.status(), '격리된 작성자 세션을 확인합니다.').toBe(200);
  assertVirtualActor('author', (await identity.json()).data);
  const apiContainer = isolatedApiContainer(project || '', composeFile || '', runId || '');
  let scheduleId: string | undefined;
  try {
    await page.goto(verifiedBase);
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
      const replacement = dashboard.templates.find(
        // 문서형 일정의 대기 회차에는 같은 문서형 양식만 바로 적용된다.
        (item: { id: string; definition_format?: string }) =>
          item.id !== template.id && (item.definition_format ?? 'docx_v1') === 'docx_v1',
      );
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
    scheduleId = setup.scheduleId;
    const seed = `import secrets, sys\nfrom datetime import timedelta\nfrom app.core.config import Config\nfrom app.platform.database.store import UnitOfWork,create_engine\ne=create_engine(Config(_env_file=None).database_url)\nwith e.begin() as c:\n u=UnitOfWork(c); u.add('schedule_occurrences',schedule_id=sys.argv[1],scheduled_at=u.timestamp-timedelta(minutes=1),timezone='UTC',period_start=u.timestamp-timedelta(days=1),period_end=u.timestamp-timedelta(minutes=1),registration_order=secrets.randbits(48),status='queued',schedule_version=1)\ne.dispose()`;
    execFileSync('docker', ['exec', '-i', apiContainer, 'python', '-c', seed, setup.scheduleId]);
    await page.goto('/mypage?section=report');
    const schedule = page.locator('.item').filter({ hasText: '매일 · 09:00 · UTC' }).last();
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
  } finally {
    if (scheduleId) await releaseScheduleOccurrences(authorState || '', scheduleId);
  }
});

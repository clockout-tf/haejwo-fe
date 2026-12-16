import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, type Page } from '@playwright/test';
import type {
  PcCommand,
  Registration,
  Source,
  TemplateVersionSummary,
  Upload,
} from '@/shared/api/generated/types';
import { type Actor, until } from './actor';
import { blankWeeklyAnswer } from './blank-weekly-answer';

export async function registerCompanyFlow(
  writer: Actor,
  companyId: string,
  title: string,
  fixture: string,
) {
  const owner = { kind: 'company', company_id: companyId };
  const bytes = readFileSync(fixture);
  const upload = await writer.call<Upload>(
    'POST',
    '/uploads',
    {
      purpose: 'template_registration',
      owner,
      filename: basename(fixture),
      media_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size_bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
    201,
  );
  await writer.call('PUT', `/uploads/${upload.id}/content`, bytes);
  const analyzing = await writer.call<Registration>(
    'POST',
    '/template-registrations',
    {
      owner,
      title,
      source_upload_id: upload.id,
      previous_template_id: null,
      example_upload_ids: [],
    },
    201,
  );
  const path = `/template-registrations/${analyzing.id}`;
  async function waitForStatus(status: Registration['status']) {
    return until(
      async () => {
        const state = await writer.call<Registration>('GET', path);
        if (state.status === 'failed')
          throw new Error(
            `회사 양식 검증 실패: ${state.issues.map((issue) => issue.code).join(', ')}`,
          );
        return state.status === status ? state : undefined;
      },
      `회사 양식 ${status}`,
      40_000,
    );
  }
  const analyzed = await waitForStatus('needs_confirmation');
  const candidate = analyzed.candidate;
  if (candidate?.calculation_plan.mode !== 'none')
    throw new Error('이 시험은 직접 입력이 가능한 비계산 회사 양식을 사용합니다.');
  const answers = Object.fromEntries(
    analyzed.questions.map((question) => {
      const answer = blankWeeklyAnswer(question, candidate);
      if (!answer) throw new Error(`회사 양식 확인 항목의 목적을 검증하세요: ${question.id}`);
      return [question.id, answer];
    }),
  );
  const confirmed = await writer.call<Registration>('PATCH', path, {
    candidate,
    answers,
    expected_revision: analyzed.revision,
  });
  await writer.call(
    'POST',
    `${path}/validate`,
    {
      expected_revision: confirmed.revision,
      candidate_digest: confirmed.candidate_digest,
    },
    202,
  );
  const ready = await waitForStatus('ready');
  return writer.call<TemplateVersionSummary>(
    'POST',
    `${path}/activate`,
    { expected_revision: ready.revision, validated_digest: ready.validated_digest },
    201,
  );
}

export async function registerPcOutput(page: Page, owner: Actor, directoryName: string) {
  const deviceId = randomUUID();
  const locator = randomUUID();
  await owner.call('POST', '/devices/heartbeat', { device_id: deviceId });
  const source = await owner.call<Source>(
    'POST',
    '/sources',
    {
      kind: 'pc',
      purpose: 'output',
      device_id: deviceId,
      locator,
    },
    201,
  );
  const setupPath = '/__e2e_company_pc_output__';
  await page.route(`**${setupPath}`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>격리 PC 폴더</title>' }),
  );
  await page.goto(setupPath);
  await page.evaluate(
    async ({ userId, deviceId, locator, directoryName }) => {
      localStorage.setItem(`haejwo-device-${userId}`, deviceId);
      const root = await navigator.storage.getDirectory();
      const directory = await root.getDirectoryHandle(directoryName, { create: true });
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('haejwo-browser-v1', 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore('records', { keyPath: 'key' });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction('records', 'readwrite');
          transaction.objectStore('records').put({
            key: `${userId}:folder:${locator}`,
            kind: 'folder',
            userId,
            value: directory,
          });
          transaction.oncomplete = () => resolve();
          transaction.onabort = () => reject(transaction.error);
          transaction.onerror = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { userId: owner.id, deviceId, locator, directoryName },
  );
  return { deviceId, sourceId: source.id };
}

export async function comparePcOutputs(
  page: Page,
  writer: Actor,
  rootName: string,
  commands: PcCommand[],
) {
  const evidence = [];
  for (const command of commands) {
    const { relative_locator, sha256, file_ref_id } = command.target;
    if (
      typeof relative_locator !== 'string' ||
      typeof sha256 !== 'string' ||
      typeof file_ref_id !== 'string'
    )
      throw new Error('PC 저장 명령에 확정 경로 및 해시가 필요합니다.');
    const fileResponse = await writer.api.get(`/api/v1/files/${file_ref_id}`);
    expect(fileResponse.status()).toBe(200);
    expect(
      createHash('sha256')
        .update(await fileResponse.body())
        .digest('hex'),
    ).toBe(sha256);
    const local = await page.evaluate(
      async ({ rootName, relativeLocator }) => {
        const root = await navigator.storage.getDirectory();
        let parent = await root.getDirectoryHandle(rootName);
        const path = relativeLocator.split('/');
        const fileName = path.pop();
        if (!fileName) throw new Error('PC 저장 파일명 없음');
        for (const directory of path) parent = await parent.getDirectoryHandle(directory);
        const file = await (await parent.getFileHandle(fileName)).getFile();
        const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        return {
          size: file.size,
          sha256: Array.from(new Uint8Array(digest), (byte) =>
            byte.toString(16).padStart(2, '0'),
          ).join(''),
        };
      },
      { rootName, relativeLocator: relative_locator },
    );
    expect(local.sha256).toBe(sha256);
    expect(local.size).toBeGreaterThan(0);
    evidence.push({ extension: relative_locator.split('.').at(-1), ...local });
  }
  return evidence;
}

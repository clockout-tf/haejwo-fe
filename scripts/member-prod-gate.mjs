// main의 회원 화면을 PROD에 올려도 되는지 확인한다. deploy-member-prod.yml의 check 작업이 쓴다.
// 하나라도 어긋나면 실패하고 승인 요청까지 가지 않는다.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkState, lastDeployment } from "./member-deploy-gate.mjs";

const DEV_WORKFLOW = "deploy-member-static.yml";
const CONTRACT = "apps/user/scripts/openapi-source.json";
const DEPLOY_PATHS = ["apps/user", "scripts/frontend-csp-manifest.py"];

export function problems({ isHead, checks, dev, changed, contract, beContract }) {
  const found = [];
  if (!isHead) found.push("main의 최신 커밋이 아닙니다");
  if (checks !== "passed") found.push("필수 검사를 모두 통과하지 않았습니다");
  if (dev?.conclusion !== "success") found.push("DEV 배포 성공 기록이 없습니다");
  else if (changed) found.push(`DEV에 배포한 ${dev.sha.slice(0, 7)} 이후 회원 화면이 바뀌었습니다. DEV에서 먼저 확인하세요`);
  if (!contract || contract !== beContract) found.push("화면과 PROD 백엔드의 API 계약이 다릅니다. PROD 백엔드를 먼저 올리세요");
  return found;
}

async function main() {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, GH_TOKEN: token, PROD_BE_SHA: beSha = "" } = process.env;
  if (!/^[0-9a-f]{40}$/.test(beSha)) throw new Error("저장소 변수 PROD_BE_SHA에 PROD 백엔드 커밋 40자리가 필요합니다");
  const get = async (url, headers = {}) => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`${response.status}: ${url}`);
    return response;
  };
  const api = async (path) =>
    (await get(`https://api.github.com/repos/${repo}/${path}`, {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    })).json();
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

  const { workflow_runs } = await api(`actions/workflows/${DEV_WORKFLOW}/runs?branch=main&status=completed&per_page=30`);
  const runs = [];
  for (const run of workflow_runs) {
    runs.push({ sha: run.head_sha, jobs: (await api(`actions/runs/${run.id}/jobs`)).jobs });
    if (lastDeployment(runs)) break;
  }
  const dev = lastDeployment(runs);
  const openapi = await get(`https://raw.githubusercontent.com/clockout-tf/haejwo-be/${beSha}/docs/openapi.yaml`);
  const found = problems({
    isHead: (await api("git/ref/heads/main")).object.sha === sha,
    checks: checkState((await api(`commits/${sha}/check-runs?per_page=100`)).check_runs),
    dev,
    changed: dev ? git("diff", "--name-only", dev.sha, sha, "--", ...DEPLOY_PATHS).trim() !== "" : true,
    contract: JSON.parse(git("show", `${sha}:${CONTRACT}`)).sha256,
    beContract: createHash("sha256").update(Buffer.from(await openapi.arrayBuffer())).digest("hex"),
  });
  const lines = [
    "### PROD 회원 화면 배포 후보",
    `- 화면 커밋: \`${sha.slice(0, 7)}\``,
    `- DEV 확인본: \`${dev?.sha.slice(0, 7) ?? "없음"}\``,
    `- PROD 백엔드: \`${beSha.slice(0, 7)}\``,
    ...(found.length ? found.map((text) => `- ❌ ${text}`) : ["- ✅ 필수 검사, DEV 확인본, API 계약 일치"]),
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  for (const text of found) console.log(`::error title=PROD 배포 중단::${text}`);
  if (found.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();

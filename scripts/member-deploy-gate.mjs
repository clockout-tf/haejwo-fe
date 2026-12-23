// main push를 DEV 회원 화면에 자동 배포해도 되는지 판정한다. deploy-member-static.yml의 gate 작업이 쓴다.
// deploy: 배포 / skip: 배포할 필요 없음(정상 종료) / hold: 사람이 확인 후 수동 버튼으로 배포(실패로 표시해 알림)
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const REQUIRED_CHECKS = [
  "main 기준 설치·정적 검사·빌드",
  "source-boundary",
  "isolated-apps (user)",
  "isolated-apps (operator)",
];
const WORKFLOW = "deploy-member-static.yml";
const CONTRACT = "apps/user/scripts/openapi-source.json";
const DEPLOY_PATHS = ["apps/user", "scripts/frontend-csp-manifest.py"];

// 같은 이름의 검사가 여러 번 돌았으면 가장 최근 실행만 본다.
export function checkState(runs) {
  const latest = new Map();
  for (const run of runs) {
    if (run.app?.slug !== "github-actions") continue;
    if (!latest.has(run.name) || latest.get(run.name).id < run.id) latest.set(run.name, run);
  }
  const required = REQUIRED_CHECKS.map((name) => latest.get(name));
  if (required.some((run) => run?.status === "completed" && run.conclusion !== "success")) return "failed";
  return required.every((run) => run?.status === "completed") ? "passed" : "pending";
}

// 배포 작업이 실제로 돈 가장 최근 실행을 고른다. 판정만 하고 끝난 실행은 배포로 치지 않는다.
export function lastDeployment(runs) {
  for (const run of runs) {
    const job = run.jobs.find(({ name }) => name === "deploy");
    if (job?.conclusion && job.conclusion !== "skipped") return { sha: run.sha, conclusion: job.conclusion };
  }
  return null;
}

export function decide({ last, changed, lastContract, contract }) {
  if (!last) return { action: "hold", reason: "이전 배포 기록을 찾지 못했습니다" };
  if (last.conclusion !== "success") {
    return { action: "hold", reason: `직전 배포(${last.sha.slice(0, 7)})가 완료되지 않았습니다` };
  }
  if (!contract || !lastContract) return { action: "hold", reason: "API 계약 해시를 읽지 못했습니다" };
  if (contract !== lastContract) {
    return { action: "hold", reason: "API 계약이 바뀌었습니다. BE 배포를 먼저 확인하세요" };
  }
  if (!changed) return { action: "skip", reason: "마지막 배포 이후 회원 화면 변경이 없습니다" };
  return { action: "deploy", reason: `마지막 배포 ${last.sha.slice(0, 7)}와 API 계약이 같습니다` };
}

async function main() {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, GITHUB_RUN_ID: runId, GH_TOKEN: token } = process.env;
  const api = async (path) => {
    const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}: ${path}`);
    return response.json();
  };
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const contractAt = (ref) => JSON.parse(git("show", `${ref}:${CONTRACT}`)).sha256;
  const finish = ({ action, reason }) => {
    appendFileSync(process.env.GITHUB_OUTPUT, `deploy=${action === "deploy"}\n`);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `자동 배포 판정: ${action} · ${reason}\n`);
    console.log(`::${action === "hold" ? "error" : "notice"} title=DEV 회원 자동 배포::${reason}`);
    if (action === "hold") process.exitCode = 1;
  };

  const deadline = Date.now() + 30 * 60_000;
  for (;;) {
    const head = (await api("git/ref/heads/main")).object.sha;
    if (head !== sha) return finish({ action: "skip", reason: "main에 더 새로운 커밋이 있습니다" });
    const state = checkState((await api(`commits/${sha}/check-runs?per_page=100`)).check_runs);
    if (state === "passed") break;
    if (state === "failed") return finish({ action: "skip", reason: "필수 검사를 통과하지 못했습니다" });
    if (Date.now() > deadline) return finish({ action: "hold", reason: "필수 검사가 30분 안에 끝나지 않았습니다" });
    await new Promise((resolve) => setTimeout(resolve, 20_000));
  }

  const { workflow_runs } = await api(`actions/workflows/${WORKFLOW}/runs?branch=main&status=completed&per_page=30`);
  const runs = [];
  for (const run of workflow_runs) {
    if (String(run.id) === runId) continue;
    runs.push({ sha: run.head_sha, jobs: (await api(`actions/runs/${run.id}/jobs`)).jobs });
    if (lastDeployment(runs)) break;
  }
  const last = lastDeployment(runs);
  finish(
    decide({
      last,
      changed: last ? git("diff", "--name-only", last.sha, sha, "--", ...DEPLOY_PATHS).trim() !== "" : true,
      lastContract: last && contractAt(last.sha),
      contract: contractAt(sha),
    }),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();

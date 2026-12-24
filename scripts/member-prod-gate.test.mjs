import assert from "node:assert/strict";
import test from "node:test";
import { problems } from "./member-prod-gate.mjs";

const ok = {
  isHead: true, checks: "passed", dev: { sha: "a".repeat(40), conclusion: "success" },
  changed: false, contract: "x", beContract: "x",
};

test("모든 조건이 맞으면 통과한다", () => assert.deepEqual(problems(ok), []));

for (const [name, change] of Object.entries({
  "최신 main이 아님": { isHead: false },
  "검사 진행 중": { checks: "pending" },
  "검사 실패": { checks: "failed" },
  "DEV 배포 기록 없음": { dev: null },
  "DEV 배포 실패": { dev: { sha: "a", conclusion: "failure" } },
  "DEV 이후 화면 변경": { changed: true },
  "API 계약 불일치": { beContract: "y" },
  "API 계약 없음": { contract: undefined, beContract: undefined },
})) test(`막는다: ${name}`, () => assert.equal(problems({ ...ok, ...change }).length, 1));

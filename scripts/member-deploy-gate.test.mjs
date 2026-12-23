import assert from "node:assert/strict";
import test from "node:test";
import { checkState, decide, lastDeployment, REQUIRED_CHECKS } from "./member-deploy-gate.mjs";

const check = (name, id, conclusion = "success", status = "completed") => ({
  name, id, status, conclusion, app: { slug: "github-actions" },
});
const green = REQUIRED_CHECKS.map((name, id) => check(name, id));
const run = (sha, conclusion) => ({ sha, jobs: [{ name: "gate", conclusion: "success" }, { name: "deploy", conclusion }] });
const ok = { last: { sha: "a".repeat(40), conclusion: "success" }, changed: true, lastContract: "x", contract: "x" };

test("필수 검사가 모두 성공해야 통과한다", () => {
  assert.equal(checkState(green), "passed");
  assert.equal(checkState(green.slice(1)), "pending");
  assert.equal(checkState([...green, check(REQUIRED_CHECKS[0], 99, null, "in_progress")]), "pending");
});

test("실패·취소는 막고 재실행 성공은 최신 결과로 본다", () => {
  assert.equal(checkState([...green, check(REQUIRED_CHECKS[0], 99, "failure")]), "failed");
  assert.equal(checkState([...green, check(REQUIRED_CHECKS[0], 99, "cancelled")]), "failed");
  assert.equal(checkState([check(REQUIRED_CHECKS[0], -1, "failure"), ...green]), "passed");
});

test("다른 앱이 만든 같은 이름의 검사는 세지 않는다", () => {
  const fake = { ...check(REQUIRED_CHECKS[0], 99), app: { slug: "other" } };
  assert.equal(checkState([...green.slice(1), fake]), "pending");
});

test("판정만 한 실행은 건너뛰고 실패한 배포는 건너뛰지 않는다", () => {
  assert.equal(lastDeployment([run("b", "skipped"), run("a", "success")]).sha, "a");
  assert.equal(lastDeployment([run("b", "failure"), run("a", "success")]).conclusion, "failure");
  assert.equal(lastDeployment([]), null);
});

test("계약이 같고 회원 화면이 바뀐 경우에만 배포한다", () => {
  assert.equal(decide(ok).action, "deploy");
  assert.equal(decide({ ...ok, changed: false }).action, "skip");
  assert.equal(decide({ ...ok, contract: "y" }).action, "hold");
  assert.equal(decide({ ...ok, contract: undefined, lastContract: undefined }).action, "hold");
  assert.equal(decide({ ...ok, last: { ...ok.last, conclusion: "failure" } }).action, "hold");
  assert.equal(decide({ ...ok, last: null }).action, "hold");
});

#!/usr/bin/env python3
"""PROD 회원 화면의 백업, HTML 업로드, 배포 확인. deploy-member-prod.yml이 쓴다.

릴리스 폴더 형식은 새 배포와 원복이 같다: files/(화면 파일)와 csp.json(HTML별 CSP 메타데이터, 없으면 null).
"""

import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

# 이름에 해시가 있거나(덮어쓰지 않음) 크고 바뀌지 않는 파일은 백업하지 않는다.
SKIP = ("_next/static/", "fonts/", "theme-fonts/")


def aws(*args):
    return subprocess.run(["aws", *args], check=True, capture_output=True, text=True).stdout


def keys(root):
    return sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file())


def backup(release, target, bucket):
    """이번 배포가 덮어쓸 파일만 저장한다."""
    files = target / "files"
    files.mkdir(parents=True)
    aws("s3", "sync", f"s3://{bucket}", str(files), "--only-show-errors",
        "--exclude", "*/", *(arg for prefix in SKIP for arg in ("--exclude", f"{prefix}*")),
        # index.html로 연결하기 전에 쓰던 복사본. 같은 이름의 폴더와 충돌한다.
        *(arg for name in ("404", "admin", "guide", "mypage", "privacy", "review", "support", "terms")
          for arg in ("--exclude", name)))
    overwritten = set(keys(release / "files"))
    csp = {}
    for key in keys(files):
        if key not in overwritten:
            (files / key).unlink()
        elif key.endswith(".html"):
            head = json.loads(aws("s3api", "head-object", "--bucket", bucket, "--key", key))
            csp[key] = (head.get("Metadata") or {}).get("csp")
    if "index.html" not in csp:
        sys.exit("백업에 index.html이 없어 중단합니다")
    (target / "csp.json").write_text(json.dumps(csp, indent=2), encoding="utf-8")
    print(f"백업 파일 {len(keys(files))}개, HTML {len(csp)}개")


def upload_html(release, bucket):
    csp = json.loads((release / "csp.json").read_text(encoding="utf-8"))
    for key, value in csp.items():
        aws("s3", "cp", str(release / "files" / key), f"s3://{bucket}/{key}", "--only-show-errors",
            "--content-type", "text/html; charset=utf-8", "--cache-control", "no-cache",
            *(("--metadata", f"csp={value}") if value else ()))
    print(f"HTML {len(csp)}개 업로드")


def page_errors(path, status, headers, body, expected, csp):
    headers = {name.lower(): value for name, value in headers.items()}
    errors = []
    if status != 200:
        errors.append(f"{path} 상태 {status}")
    if body != expected:
        errors.append(f"{path} 내용이 올린 파일과 다름")
    if "x-amz-meta-csp" in headers:
        errors.append(f"{path} 내부 메타데이터 노출")
    if "content-security-policy" in headers:
        errors.append(f"{path} CSP가 강제로 적용됨")
    policy = headers.get("content-security-policy-report-only")
    if not policy:
        errors.append(f"{path} CSP Report-Only 없음")
    elif csp:
        actual = set(re.findall(r"'(sha256-[A-Za-z0-9+/=]+)'", policy.split(";")[0]))
        if actual != set(csp.split()[1:]):
            errors.append(f"{path} CSP 해시 불일치")
    return errors


def verify(release, site):
    csp = json.loads((release / "csp.json").read_text(encoding="utf-8"))
    errors = []
    for key, value in csp.items():
        if key != "index.html" and (not key.endswith("/index.html") or key.startswith(("404/", "_not-found/"))):
            continue
        page = "/" + key.removesuffix("index.html")
        for path in {page, page.rstrip("/") or "/"}:
            request = urllib.request.Request(site + path, headers={"Cache-Control": "no-cache"})
            with urllib.request.urlopen(request, timeout=20) as response:
                result = page_errors(path, response.status, dict(response.headers), response.read(),
                                     (release / "files" / key).read_bytes(), value)
            errors += result
            print(path, "실패" if result else "정상")
    for path in ("/favicon.ico", "/logo.png", "/api/v1/health"):
        with urllib.request.urlopen(site + path, timeout=20) as response:
            print(path, response.status)
    if errors:
        sys.exit("\n".join(errors))


if __name__ == "__main__":
    command, release = sys.argv[1], Path(sys.argv[2])
    if command == "backup":
        backup(release, Path(sys.argv[3]), os.environ["BUCKET"])
    elif command == "upload-html":
        upload_html(release, os.environ["BUCKET"])
    elif command == "verify":
        verify(release, os.environ["SITE"])
    else:
        sys.exit(f"알 수 없는 명령: {command}")

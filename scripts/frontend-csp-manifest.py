#!/usr/bin/env python3
"""회원 FE 정적 HTML별로 S3 CSP 메타데이터 값을 계산한다."""

import argparse
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path


class InlineScripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.body = None
        self.hashes = set()

    def handle_starttag(self, tag, attrs):
        if tag == "script" and not any(name == "src" for name, _ in attrs):
            self.body = []

    def handle_data(self, data):
        if self.body is not None:
            self.body.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.body is not None:
            source = "".join(self.body)
            if source.strip():
                digest = hashlib.sha256(source.encode("utf-8")).digest()
                self.hashes.add("sha256-" + base64.b64encode(digest).decode("ascii"))
            self.body = None


def main():
    arg_parser = argparse.ArgumentParser(description=__doc__)
    arg_parser.add_argument("out", type=Path)
    args = arg_parser.parse_args()
    if not (args.out / "index.html").is_file():
        arg_parser.error("회원 FE 정적 빌드의 index.html이 필요합니다")

    manifest = {}
    for html in sorted(args.out.rglob("*.html")):
        key = html.relative_to(args.out).as_posix()
        parser = InlineScripts()
        parser.feed(html.read_text(encoding="utf-8"))
        parser.close()
        if parser.body is not None:
            arg_parser.error(f"{key}: 닫히지 않은 script 요소")
        # 유효한 빈 목록과 메타데이터 누락을 구별한다.
        metadata = "v1" + "".join(f" {value}" for value in sorted(parser.hashes))
        if len("x-amz-meta-csp") + len(metadata) > 2048:
            arg_parser.error(f"{key}: CSP 메타데이터가 2 KiB를 초과합니다")
        manifest[key] = metadata
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

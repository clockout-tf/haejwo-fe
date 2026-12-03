"""haejwo-docs openapi.yaml로 src/shared/api/generated/{contract.ts,types.ts}를 생성한다.

사용법 (Python 3.14, PyYAML 6.0.3 — 기술 스택 B36과 같은 버전):
  python3 scripts/generate_api_contract.py <openapi.yaml>          # 생성 파일을 다시 쓴다
  python3 scripts/generate_api_contract.py <openapi.yaml> --check  # 생성 결과와 저장소 파일이 다르면 1로 종료
"""

import json
import sys
from pathlib import Path

import yaml

METHODS = ('get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace')
OUT_DIR = Path(__file__).resolve().parent.parent / 'src' / 'shared' / 'api' / 'generated'


def load(path):
    with open(path, encoding='utf-8') as f:
        return yaml.safe_load(f)


def resolve(doc, node):
    while isinstance(node, dict) and '$ref' in node and len(node) == 1:
        cur = doc
        for part in node['$ref'].lstrip('#/').split('/'):
            cur = cur[part]
        node = cur
    return node


def iter_ops(doc):
    for path, item in doc['paths'].items():
        for method, op in item.items():
            if method in METHODS and isinstance(op, dict) and 'operationId' in op:
                yield method, path, op, item


def op_params(doc, op, item):
    return [resolve(doc, p) for p in (item.get('parameters') or []) + (op.get('parameters') or [])]


def build_contract(doc):
    operations = {}
    for method, path, op, item in iter_ops(doc):
        params = op_params(doc, op, item)
        request = resolve(doc, op.get('requestBody')) if op.get('requestBody') else None
        body, content_type = {}, ''
        if request:
            content_type, media = next(iter(request['content'].items()))
            body = media.get('schema', {})
        ok = [status for status in op['responses'] if status[0] in '23']
        response = resolve(doc, op['responses'][ok[0]]) if ok else {}
        response_type, response_schema = '', {}
        content = response.get('content') or {}
        if content:
            response_type, media = next(iter(content.items()))
            schema = media.get('schema', {})
            if response_type == 'application/json':
                schema = resolve(doc, schema)
                response_schema = schema.get('properties', {}).get('data', schema)
            else:
                response_schema = schema
        names = [p['name'] for p in params]
        operations[op['operationId']] = {
            'method': method.upper(),
            'path': path,
            'summary': op.get('summary', ''),
            'pathParams': [p['name'] for p in params if p['in'] == 'path'],
            'queryParams': [p for p in params if p['in'] == 'query'],
            'body': body,
            'contentType': content_type,
            'responseType': response_type,
            'csrf': 'X-CSRF-Token' in names,
            'idempotency': 'Idempotency-Key' in names,
            'responseSchema': response_schema,
            'uiErrorAction': op.get('x-ui-error-action', ''),
        }
    return {'operations': operations, 'schemas': doc['components']['schemas']}


def ts(schema):
    if not schema:
        return 'unknown'
    if '$ref' in schema:
        return schema['$ref'].split('/')[-1]
    for key in ('oneOf', 'anyOf'):
        if key in schema:
            return ' | '.join(f'({ts(s)})' for s in schema[key])
    # 조건부 필수(if/then)만 담긴 allOf는 무시하고 properties로 타입을 만든다.
    if 'allOf' in schema and 'properties' not in schema:
        return ' & '.join(f'({ts(s)})' for s in schema['allOf'])
    if 'const' in schema:
        return json.dumps(schema['const'], ensure_ascii=False)
    if 'enum' in schema:
        return ' | '.join(json.dumps(v, ensure_ascii=False) for v in schema['enum'])
    kind = schema.get('type')
    if isinstance(kind, list):
        return ' | '.join(f'({ts({**schema, "type": k})})' for k in kind)
    if kind == 'null':
        return 'null'
    if kind == 'string':
        return 'Blob' if schema.get('format') == 'binary' else 'string'
    if kind in ('integer', 'number'):
        return 'number'
    if kind == 'boolean':
        return 'boolean'
    if kind == 'array':
        return f'Array<{ts(schema.get("items", {}))}>'
    if kind == 'object' or 'properties' in schema:
        props = schema.get('properties')
        if not props:
            extra = schema.get('additionalProperties')
            if isinstance(extra, dict) and extra:
                return f'Record<string, {ts(extra)}>'
            return 'Record<string, unknown>'
        required = set(schema.get('required', []))
        fields = [
            f'{json.dumps(k, ensure_ascii=False)}{"" if k in required else "?"}: {ts(v)}'
            for k, v in props.items()
        ]
        return '{ ' + '; '.join(fields) + ' }'
    return 'unknown'


def params_ts(params):
    if not params:
        return 'Record<string, never>'
    fields = [
        f'{json.dumps(p["name"])}{"" if p.get("required") else "?"}: {ts(p.get("schema", {}))}'
        for p in params
    ]
    return '{ ' + '; '.join(fields) + ' }'


def build_types(doc, contract, header):
    lines = [header]
    for name, schema in doc['components']['schemas'].items():
        lines.append(f'export type {name} = {ts(schema)};')
    lines.append('export interface Operations {')
    for _method, _path, op, item in iter_ops(doc):
        meta = contract['operations'][op['operationId']]
        params = op_params(doc, op, item)
        path_type = params_ts([p for p in params if p['in'] == 'path'])
        query_type = params_ts([p for p in params if p['in'] == 'query'])
        if not meta['contentType']:
            body = 'undefined'
        elif meta['contentType'] == 'multipart/form-data':
            body = 'FormData'
        else:
            body = ts(meta['body'])
        data = ts(meta['responseSchema']) if meta['responseSchema'] else 'unknown'
        lines.append(
            f'  {op["operationId"]}: {{ path: {path_type}; query: {query_type}; body: {body}; data: {data} }};'
        )
    lines.append('}')
    lines.append('export type OperationId = keyof Operations;')
    return '\n'.join(lines) + '\n'


def build_contract_ts(contract, header):
    # JSON 대신 타입을 붙인 TS로 출력해 계약 데이터가 Contract 타입과 맞는지 typecheck가 검사한다.
    data = json.dumps(contract, ensure_ascii=False, indent=2)
    return (
        f'{header}\n'
        "import type { Contract } from '../contract-types';\n\n"
        f'export const contract: Contract = {data};\n'
    )


def generate(source):
    doc = load(source)
    header = f'// Generated from haejwo-docs openapi.yaml v{doc["info"]["version"]}. Do not edit.'
    contract = build_contract(doc)
    return {
        'contract.ts': build_contract_ts(contract, header),
        'types.ts': build_types(doc, contract, header),
    }


def main(argv):
    if len(argv) not in (1, 2) or (len(argv) == 2 and argv[1] != '--check'):
        print('사용법: generate_api_contract.py <openapi.yaml> [--check]', file=sys.stderr)
        return 2
    outputs = generate(argv[0])
    if len(argv) == 2:
        stale = [
            name
            for name, text in outputs.items()
            if not (OUT_DIR / name).exists() or (OUT_DIR / name).read_text(encoding='utf-8') != text
        ]
        for name in stale:
            print(f'생성 결과와 다름: src/shared/api/generated/{name}', file=sys.stderr)
        return 1 if stale else 0
    for name, text in outputs.items():
        (OUT_DIR / name).write_text(text, encoding='utf-8')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

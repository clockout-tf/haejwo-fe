"""haejwo-be docs/openapi.yaml에서 운영자용 API 계약을 생성한다.

사용법 (Python 3.14, PyYAML 6.0.3 — 기술 스택 B36과 같은 버전):
  python3 scripts/generate_api_contract.py <openapi.yaml>          # 운영자용 계약 생성
  python3 scripts/generate_api_contract.py <openapi.yaml> --check  # 운영자 계약 검사
"""

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import yaml

METHODS = ('get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace')
APP_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = APP_ROOT / 'src' / 'shared' / 'api' / 'generated'
SOURCE_METADATA = Path(__file__).with_name('openapi-source.json')


def load(path):
    with open(path, encoding='utf-8') as f:
        return yaml.safe_load(f)


def load_pinned_source(source, metadata):
    source_path = Path(source).resolve()
    content = source_path.read_bytes()
    if hashlib.sha256(content).hexdigest() != metadata['sha256']:
        revision = metadata['revision']
        if revision.startswith('WORKTREE@') or not re.fullmatch(r'[0-9a-f]{40}', revision):
            raise ValueError('OpenAPI 원본이 기준 문서와 다릅니다. scripts/openapi-source.json을 갱신하세요.')
        result = subprocess.run(
            ['git', '-C', str(source_path.parent), 'show', f'{revision}:{source_path.name}'],
            capture_output=True,
            check=False,
        )
        if result.returncode != 0:
            raise ValueError('고정된 OpenAPI 커밋을 haejwo-docs 저장소에서 찾을 수 없습니다.')
        content = result.stdout
        if hashlib.sha256(content).hexdigest() != metadata['sha256']:
            raise ValueError('고정된 OpenAPI 커밋의 SHA256이 scripts/openapi-source.json과 다릅니다.')
    return yaml.safe_load(content)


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


def referenced_schemas(value):
    if isinstance(value, dict):
        ref = value.get('$ref')
        if isinstance(ref, str) and ref.startswith('#/components/schemas/'):
            yield ref.rsplit('/', 1)[-1]
        for child in value.values():
            yield from referenced_schemas(child)
    elif isinstance(value, list):
        for child in value:
            yield from referenced_schemas(child)


def schema_closure(schemas, roots):
    retained = set()
    pending = list(roots) + ['Error']
    while pending:
        name = pending.pop()
        if name in retained or name not in schemas:
            continue
        retained.add(name)
        pending.extend(referenced_schemas(schemas[name]))
    return {name: schema for name, schema in schemas.items() if name in retained}


def referenced_schema_ids(schemas):
    referenced = set()
    for root in (APP_ROOT / 'app', APP_ROOT / 'src'):
        for path in root.rglob('*'):
            if not path.is_file() or path.suffix not in ('.js', '.jsx', '.ts', '.tsx'):
                continue
            if 'generated' in path.parts or 'node_modules' in path.parts:
                continue
            content = path.read_text(encoding='utf-8')
            referenced.update(
                schema_id
                for schema_id in schemas
                if re.search(rf'\b{re.escape(schema_id)}\b', content)
            )
    return referenced


def build_contract(doc, operation_ids, schema_ids):
    operations = {}
    for method, path, op, item in iter_ops(doc):
        if op['operationId'] not in operation_ids:
            continue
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
            'csrf': 'X-CSRF-Token' in names or (
                method in ('post', 'put', 'patch', 'delete') and bool(op.get('security', doc.get('security')))
            ),
            'idempotency': 'Idempotency-Key' in names,
            'responseSchema': response_schema,
            'uiErrorAction': op.get('x-ui-error-action', ''),
        }
    schemas = doc['components']['schemas']
    roots = list(schema_ids)
    for operation in operations.values():
        roots.extend(referenced_schemas(operation))
    schemas = schema_closure(schemas, roots)
    return {'operations': operations, 'schemas': schemas}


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


def build_types(doc, contract, header, operation_ids):
    lines = [header]
    for name, schema in contract['schemas'].items():
        lines.append(f'export type {name} = {ts(schema)};')
    lines.append('export interface Operations {')
    for _method, _path, op, item in iter_ops(doc):
        if op['operationId'] not in operation_ids:
            continue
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
        "import type { Contract } from '../contract-types';\n"
        "import type { OperationId } from './types';\n\n"
        f'export const contract: Contract<OperationId> = {data};\n'
    )


def referenced_operation_ids(operation_ids):
    referenced = set()
    operation_call = re.compile(
        r"\b(?:call|callRaw|useApi|usePagedApi)\(\s*['\"]([A-Za-z][A-Za-z0-9_]*)['\"]"
    )
    operation_prop = re.compile(r"\bop\s*=\s*['\"]([A-Za-z][A-Za-z0-9_]*)['\"]")
    for root in (APP_ROOT / 'app', APP_ROOT / 'src'):
        for path in root.rglob('*'):
            if not path.is_file() or path.suffix not in ('.js', '.jsx', '.ts', '.tsx'):
                continue
            if 'generated' in path.parts or 'node_modules' in path.parts:
                continue
            content = path.read_text(encoding='utf-8')
            candidates = {match.group(1) for match in operation_call.finditer(content)}
            candidates.update(match.group(1) for match in operation_prop.finditer(content))
            referenced.update(candidates & operation_ids)
    return referenced


def generate(source):
    metadata = json.loads(SOURCE_METADATA.read_text(encoding='utf-8'))
    doc = load_pinned_source(source, metadata)
    operation_ids = set(metadata.get('operator_operation_ids', []))
    openapi_operation_ids = {op['operationId'] for _, _, op, _ in iter_ops(doc)}
    missing_from_openapi = operation_ids - openapi_operation_ids
    if missing_from_openapi:
        raise ValueError(
            '운영자 계약에 OpenAPI에 없는 operationId가 있습니다: '
            + ', '.join(sorted(missing_from_openapi))
        )
    source_operation_ids = referenced_operation_ids(openapi_operation_ids)
    unlisted_references = source_operation_ids - operation_ids
    if unlisted_references:
        raise ValueError(
            '운영자 앱이 참조하지만 생성 범위에 없는 operationId가 있습니다: '
            + ', '.join(sorted(unlisted_references))
        )
    unused_operations = operation_ids - source_operation_ids
    if unused_operations:
        raise ValueError(
            '운영자 앱에서 참조하지 않는 operationId가 계약에 포함되어 있습니다: '
            + ', '.join(sorted(unused_operations))
        )
    revision = metadata['revision']
    source_revision = (
        f'(working tree SHA {revision.removeprefix("WORKTREE@")})'
        if revision.startswith('WORKTREE@')
        else f'(commit {revision})'
    )
    header = (
        f'// Generated from {metadata["repository"]} openapi.yaml v{doc["info"]["version"]} '
        f'{source_revision}. Do not edit.'
    )
    contract = build_contract(
        doc,
        operation_ids,
        referenced_schema_ids(doc['components']['schemas']),
    )
    return {
        'contract.ts': build_contract_ts(contract, header),
        'types.ts': build_types(doc, contract, header, operation_ids),
    }


def main(argv):
    if not argv or len(argv) > 2 or argv[0].startswith('--'):
        print('사용법: generate_api_contract.py <openapi.yaml> [--check]', file=sys.stderr)
        return 2
    flags = argv[1:]
    if any(flag != '--check' for flag in flags) or len(set(flags)) != len(flags):
        print('사용법: generate_api_contract.py <openapi.yaml> [--check]', file=sys.stderr)
        return 2
    checking = '--check' in flags
    out_dir = OUT_DIR
    try:
        outputs = generate(argv[0])
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1
    if checking:
        stale = [
            name
            for name, text in outputs.items()
            if not (out_dir / name).exists() or (out_dir / name).read_text(encoding='utf-8') != text
        ]
        label = 'generated'
        for name in stale:
            print(f'생성 결과와 다름: src/shared/api/{label}/{name}', file=sys.stderr)
        return 1 if stale else 0
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, text in outputs.items():
        (out_dir / name).write_text(text, encoding='utf-8')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

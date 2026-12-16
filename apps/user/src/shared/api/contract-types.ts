import type { OperationId } from '@/shared/api/generated/types';

// 생성 계약(generated/contract.ts)이 따르는 타입. 계약에 쓰인 JSON Schema 키워드를 모두 선언해
// 생성 데이터가 이 타입과 다르면 typecheck가 실패한다. 검사기(schema.ts)가 모든 키워드를 구현하지는 않는다.
export interface Schema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  description?: string;
  default?: unknown;
  enum?: (string | number | boolean | null)[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: boolean | Schema;
  propertyNames?: Schema;
  minProperties?: number;
  maxProperties?: number;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  readOnly?: boolean;
  writeOnly?: boolean;
  uniqueItems?: boolean;
  if?: Schema;
  then?: Schema;
  else?: Schema;
  not?: Schema;
  [extension: `x-${string}`]: unknown;
}

export interface QueryParam {
  name: string;
  in: string;
  required?: boolean;
  schema: Schema;
  description?: string;
}

export interface OperationMeta {
  method: string;
  path: string;
  summary: string;
  pathParams: string[];
  queryParams: QueryParam[];
  body: Schema;
  contentType: string;
  responseType: string;
  csrf: boolean;
  idempotency: boolean;
  responseSchema: Schema;
  uiErrorAction: string;
}

export interface Contract<Ids extends string = OperationId> {
  operations: Record<Ids, OperationMeta>;
  schemas: Record<string, Schema>;
}

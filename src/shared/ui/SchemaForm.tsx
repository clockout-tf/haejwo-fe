'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { callRaw, operations } from '@/shared/api/client';
import type { OperationId } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { deref, isRecord, type Schema, validate } from '@/shared/api/schema';
import { removeKey, resizeKeys } from './array-keys';
import { Details, Result } from './index';

const fieldLabel = (key: string, schema: Schema): string =>
  schema.description?.split('. ')[0]?.split(' 값:')[0] || key;

const absenceLabels: Record<string, string> = {
  vacation: '휴가',
  annual_leave: '연차',
  monthly_leave: '월차',
  half_day: '반차',
  unspecified: '미지정',
};
function seed(s: Schema): unknown {
  const d = deref(s);
  if (d.enum) return d.enum[0];
  if (d.anyOf) return d.anyOf.some((v) => v.type === 'null') ? null : seed(d.anyOf[0] || {});
  if (d.type === 'object' || d.properties)
    return Object.fromEntries((d.required || []).map((k) => [k, seed(d.properties?.[k] || {})]));
  if (d.type === 'array') return [];
  if (d.type === 'boolean') return false;
  if (d.type === 'integer' || d.type === 'number') return d.minimum ?? 0;
  return '';
}
export function Field({
  schema,
  value,
  onChange,
  name,
  required = false,
}: {
  schema: Schema;
  value: unknown;
  onChange: (v: unknown) => void;
  name: string;
  required?: boolean;
}) {
  const s = deref(schema);
  const label = fieldLabel(name, schema);
  const [raw, setRaw] = useState<string | undefined>();
  if (s.anyOf || s.oneOf) {
    const choices = s.anyOf || s.oneOf || [];
    const nullable = choices.some((c) => c.type === 'null');
    const non = choices.filter((c) => c.type !== 'null');
    if (nullable && non.length === 1)
      return (
        <fieldset className="form-group">
          <legend>{label}</legend>
          <label>
            <input
              type="checkbox"
              checked={value !== null && value !== undefined}
              onChange={(e) => onChange(e.target.checked ? seed(non[0]) : null)}
            />
            값 지정
          </label>
          {value !== null && value !== undefined && (
            <Field
              schema={non[0]}
              name={name}
              value={value}
              onChange={onChange}
              required={required}
            />
          )}
        </fieldset>
      );
  }
  if (s.enum) {
    const options =
      name === 'absence_type' && value !== 'unspecified'
        ? s.enum.filter((option) => option !== 'unspecified')
        : s.enum;
    return (
      <label>
        {label}
        <select
          required={required}
          value={value === undefined ? '' : String(value)}
          onChange={(e) => onChange(options.find((v) => String(v) === e.target.value))}
        >
          {!required && <option value="">선택하지 않음</option>}
          {options.map((v) => (
            <option key={String(v)} value={String(v)}>
              {name === 'absence_type' ? absenceLabels[String(v)] || String(v) : String(v)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (s.type === 'boolean')
    return (
      <label>
        <input
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </label>
    );
  if (s.type === 'array') {
    return (
      <ArrayField
        schema={s}
        name={name}
        label={label}
        values={Array.isArray(value) ? value : []}
        onChange={onChange}
      />
    );
  }
  if (s.properties) {
    const obj = isRecord(value) ? value : {};
    return (
      <fieldset className="form-group">
        <legend>{label}</legend>
        {Object.entries(s.properties).map(([k, p]) => (
          <Field
            key={k}
            schema={p}
            name={k}
            value={obj[k]}
            required={s.required?.includes(k)}
            onChange={(v) => {
              const next = { ...obj };
              if (v === undefined) delete next[k];
              else next[k] = v;
              onChange(next);
            }}
          />
        ))}
      </fieldset>
    );
  }
  if (s.type === 'object' || s.oneOf || s.anyOf || !s.type)
    return (
      <label>
        {label} (JSON)
        <textarea
          value={raw ?? JSON.stringify(value ?? {}, null, 2)}
          onChange={(e) => {
            setRaw(e.target.value);
            try {
              onChange(JSON.parse(e.target.value));
            } catch {
              onChange(undefined);
            }
          }}
        />
      </label>
    );
  if (s.type === 'integer' || s.type === 'number')
    return (
      <label>
        {label}
        <input
          type="number"
          min={s.minimum}
          max={s.maximum}
          step={s.type === 'integer' ? 1 : 'any'}
          value={typeof value === 'number' ? value : ''}
          required={required}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        />
      </label>
    );
  return (
    <label>
      {label}
      {required ? ' *' : ''}
      <input
        type={s.writeOnly ? 'password' : s.format === 'email' ? 'email' : 'text'}
        placeholder={
          s.format === 'date-time'
            ? '2026-11-28T00:00:00Z'
            : s.format === 'uuid'
              ? 'UUID'
              : undefined
        }
        value={typeof value === 'string' ? value : ''}
        required={required}
        onChange={(e) => onChange(e.target.value === '' && !required ? undefined : e.target.value)}
      />
    </label>
  );
}
function ArrayField({
  schema,
  name,
  label,
  values,
  onChange,
}: {
  schema: Schema;
  name: string;
  label: string;
  values: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  const [keys, setKeys] = useState(() => resizeKeys({ ids: [], nextId: 0 }, values.length));
  const current = resizeKeys(keys, values.length);
  if (current !== keys) setKeys(current);
  const itemSchema = schema.items || {};
  return (
    <fieldset className="form-group">
      <legend>{label}</legend>
      {values.map((value, index) => (
        <div className="item" key={current.ids[index]}>
          <Field
            schema={itemSchema}
            value={value}
            name={`${name} ${index + 1}`}
            onChange={(next) =>
              onChange(values.map((old, position) => (position === index ? next : old)))
            }
          />
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setKeys(removeKey(current, index));
              onChange(values.filter((_, position) => position !== index));
            }}
          >
            항목 제거
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setKeys(resizeKeys(current, values.length + 1));
          onChange([...values, seed(itemSchema)]);
        }}
      >
        항목 추가
      </button>
    </fieldset>
  );
}

export function SchemaForm({
  op,
  path = {},
  initial = {},
  label,
  onSuccess,
  confirm = false,
  fields,
}: {
  op: OperationId;
  path?: Record<string, string>;
  initial?: Record<string, unknown>;
  label?: string;
  onSuccess?: (value: unknown) => void;
  confirm?: boolean;
  fields?: readonly string[];
}) {
  const m = operations[op];
  const schema = deref(m.body);
  const visibleSchema = fields
    ? {
        ...schema,
        properties: Object.fromEntries(
          Object.entries(schema.properties || {}).filter(([key]) => fields.includes(key)),
        ),
        required: schema.required?.filter((key) => fields.includes(key)),
      }
    : schema;
  const [result, setResult] = useState<unknown>();
  const action = useAction();
  const shape = useMemo(
    () =>
      z.object({ body: z.unknown() }).superRefine((v, ctx) => {
        for (const message of validate(m.body, v.body)) {
          ctx.addIssue({ code: 'custom', message, path: ['body'] });
        }
      }),
    [m.body],
  );
  const defaults = seed(schema);
  const form = useForm<{
    body: unknown;
  }>({
    defaultValues: { body: { ...(isRecord(defaults) ? defaults : {}), ...initial } },
    resolver: zodResolver(shape),
  });
  return (
    <form
      className="stack"
      onSubmit={form.handleSubmit(async (v) => {
        if (confirm && !window.confirm('서버에 변경 요청을 제출하시겠습니까?')) return;
        const r = await action.run(() =>
          callRaw(op, { path, body: m.contentType ? v.body : undefined }),
        );
        if (r !== undefined) {
          setResult(r);
          onSuccess?.(r);
        }
      })}
    >
      {m.contentType === 'application/json' &&
        Object.keys(visibleSchema.properties || {}).length > 0 && (
          <Controller
            name="body"
            control={form.control}
            render={({ field }) => (
              <Field
                schema={visibleSchema}
                name={label || m.summary}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}
      <Result error={action.error || form.formState.errors.body?.message} notice={action.notice} />
      <button disabled={action.busy} type="submit">
        {label || m.summary}
      </button>
      {result !== undefined && !onSuccess && (
        <details className="diagnostic-details">
          <summary>처리 결과 상세</summary>
          <Details data={result} />
        </details>
      )}
    </form>
  );
}

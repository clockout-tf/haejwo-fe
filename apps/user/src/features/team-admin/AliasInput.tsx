import { useRef } from 'react';

export type AliasValue = { items: string[]; draft: string };

export function mergeAliases({ items, draft }: AliasValue): string[] {
  return [
    ...new Set([...items, ...draft.split(/\r?\n/)].map((alias) => alias.trim()).filter(Boolean)),
  ];
}

export function AliasInput({
  value,
  onChange,
}: {
  value: AliasValue;
  onChange: (value: AliasValue) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function add(draft: string) {
    onChange({ items: mergeAliases({ ...value, draft }), draft: '' });
    input.current?.focus();
  }
  return (
    <div>
      <div className="team-alias-input">
        <label>
          별칭
          <input
            ref={input}
            value={value.draft}
            placeholder="입력 후 Enter"
            onChange={(event) => onChange({ ...value, draft: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              event.preventDefault();
              add(value.draft);
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text');
              if (!text.includes('\n')) return;
              event.preventDefault();
              add([value.draft, text].join('\n'));
            }}
          />
        </label>
        <button
          type="button"
          className="secondary"
          aria-label="별칭 추가"
          disabled={!value.draft.trim()}
          onClick={() => add(value.draft)}
        >
          추가
        </button>
      </div>
      {value.items.length > 0 && (
        <div className="team-alias-list">
          {value.items.map((alias, index) => (
            <button
              type="button"
              className="secondary"
              key={alias}
              aria-label={`${alias} 별칭 삭제`}
              onClick={() => {
                onChange({
                  ...value,
                  items: value.items.filter((_, position) => index !== position),
                });
                input.current?.focus();
              }}
            >
              {alias} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

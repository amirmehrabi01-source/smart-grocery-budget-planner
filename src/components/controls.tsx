import { useEffect, useState, type KeyboardEvent } from 'react';
import { MAX_TAGS, normaliseTag } from '../lib/household';

interface NumberFieldProps {
  id: string;
  label: string;
  /** Short name used in validation messages, e.g. "Age". */
  name: string;
  value: number | null;
  min: number;
  max: number;
  /** Optional fields accept an empty value, which maps to null ("no limit"). */
  optional?: boolean;
  /**
   * "blur" (default) applies the value when the user leaves the field or presses Enter, so partial input
   * such as the "2" in "2.5" is never applied. "change" applies every valid keystroke.
   */
  commit?: 'change' | 'blur';
  hint?: string;
  placeholder?: string;
  testId: string;
  parse: (raw: string) => { ok: true; value: number | null } | { ok: false; error: string };
  onValid: (value: number | null) => void;
}

/**
 * Text input for whole numbers. Invalid input is never applied: the previous valid value stays in
 * the app state and a message explains the problem, so negative or non-numeric values cannot leak in.
 */
export function NumberField({ id, label, value, optional, commit = 'blur', hint, placeholder, testId, parse, onValid }: NumberFieldProps) {
  const toText = (v: number | null) => (v === null ? '' : String(v));
  const [draft, setDraft] = useState(toText(value));
  const [error, setError] = useState<string | null>(null);

  // Follow external changes (e.g. loading the sample household) without clobbering what the user is typing.
  useEffect(() => {
    const parsed = parse(draft);
    if (!(parsed.ok && parsed.value === value)) {
      setDraft(toText(value));
      setError(null);
    }
    // Only react to the applied value changing; `draft` changes are handled by the input itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function evaluate(raw: string, apply: boolean) {
    const result = parse(raw);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    if (apply && result.value !== value) onValid(result.value);
  }

  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field__optional"> (optional)</span>}
      </label>
      <input
        id={id}
        data-testid={testId}
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        value={draft}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          evaluate(e.target.value, commit === 'change');
        }}
        onBlur={() => {
          // Tabbing through a field that was never filled should not raise an error.
          if (draft.trim() === '' && value === null && !optional) return;
          evaluate(draft, true);
        }}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            evaluate(draft, true);
          }
        }}
      />
      {error ? (
        <p id={errorId} className="field-error" role="alert" data-testid={`${testId}-error`}>
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field__hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

interface ToggleGroupProps<T extends string> {
  legend: string;
  options: readonly T[];
  selected: readonly T[];
  onChange: (next: T[]) => void;
  testIdPrefix: string;
  hint?: string;
}

/** Multi-select pill group (checkbox semantics via aria-pressed). */
export function ToggleGroup<T extends string>({ legend, options, selected, onChange, testIdPrefix, hint }: ToggleGroupProps<T>) {
  return (
    <fieldset className="toggle-group">
      <legend>{legend}</legend>
      {hint && <p className="field__hint">{hint}</p>}
      <div className="chips">
        {options.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              className={`chip${on ? ' chip--active' : ''}`}
              aria-pressed={on}
              data-testid={`${testIdPrefix}-${o}`}
              onClick={() => onChange(options.filter((x) => (x === o ? !on : selected.includes(x))))}
            >
              {o}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface SingleChoiceProps<T extends string> {
  legend: string;
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  testIdPrefix: string;
  hint?: string;
}

/** Single-select pill group (radio semantics). */
export function SingleChoice<T extends string>({ legend, options, value, onChange, testIdPrefix, hint }: SingleChoiceProps<T>) {
  return (
    <fieldset className="toggle-group">
      <legend>{legend}</legend>
      {hint && <p className="field__hint">{hint}</p>}
      <div className="chips" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={value === o}
            className={`chip${value === o ? ' chip--active' : ''}`}
            data-testid={`${testIdPrefix}-${o}`}
            onClick={() => onChange(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface TagInputProps {
  id: string;
  label: string;
  tags: string[];
  placeholder: string;
  testId: string;
  onChange: (tags: string[]) => void;
}

/** Free-text list (food likes / dislikes) with removable chips. */
export function TagInput({ id, label, tags, placeholder, testId, onChange }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  function add() {
    const tag = normaliseTag(draft);
    if (tag === null) {
      setError('Type a food first, for example "mushrooms".');
      return;
    }
    if (tags.includes(tag)) {
      setError(`"${tag}" is already in the list.`);
      return;
    }
    if (tags.length >= MAX_TAGS) {
      setError(`You can add up to ${MAX_TAGS} items.`);
      return;
    }
    setError(null);
    onChange([...tags, tag]);
    setDraft('');
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="tag-input">
        <input
          id={id}
          data-testid={`${testId}-input`}
          value={draft}
          placeholder={placeholder}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn--small" data-testid={`${testId}-add`} onClick={add}>
          Add
        </button>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {tags.length > 0 && (
        <ul className="tag-list" data-testid={`${testId}-list`}>
          {tags.map((t) => (
            <li key={t} className="tag-pill">
              {t}
              <button
                type="button"
                aria-label={`Remove ${t}`}
                data-testid={`${testId}-remove-${t}`}
                onClick={() => onChange(tags.filter((x) => x !== t))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

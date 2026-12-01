import type { ReactNode } from 'react';

export type TabId = 'shop' | 'recipes' | 'household';

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
  badges?: Partial<Record<TabId, ReactNode>>;
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'shop', label: 'Shop groceries' },
  { id: 'recipes', label: 'Meal planner' },
  { id: 'household', label: 'Household' },
];

/** Top-level navigation, shown in the header. */
export function Tabs({ active, onChange, badges }: Props) {
  return (
    <div className="tabs" role="tablist" aria-label="Planner sections">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`tab-${t.id}`}
          aria-selected={active === t.id}
          aria-controls={`panel-${t.id}`}
          className={`tabs__tab${active === t.id ? ' tabs__tab--active' : ''}`}
          data-testid={`tab-${t.id}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {badges?.[t.id] ? <span className="tabs__badge">{badges[t.id]}</span> : null}
        </button>
      ))}
    </div>
  );
}

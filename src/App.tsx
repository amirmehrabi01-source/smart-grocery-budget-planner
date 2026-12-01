import { useEffect, useRef, useState } from 'react';
import { BudgetSummary } from './components/BudgetSummary';
import { HouseholdPanel } from './components/HouseholdPanel';
import { MobileBar } from './components/MobileBar';
import { ProductCatalog } from './components/ProductCatalog';
import { RecipesPanel } from './components/RecipesPanel';
import { ShoppingList } from './components/ShoppingList';
import { Tabs, type TabId } from './components/Tabs';
import { calculateTotalCents, countUnits } from './lib/budget';
import { formatCAD } from './lib/money';
import { StoreProvider, useAppState } from './state/store';

function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#fff" />
      <path d="M9 13h3l3.2 13.5h13.6L32 16H14.2" fill="none" stroke="#521043" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17" cy="31" r="2.2" fill="#00875f" />
      <circle cx="27" cy="31" r="2.2" fill="#00875f" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M3 4h2.5l2.2 10.5h10.6L21 7H7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="19" r="1.6" fill="currentColor" />
      <circle cx="17" cy="19" r="1.6" fill="currentColor" />
    </svg>
  );
}

function Planner() {
  const [tab, setTab] = useState<TabId>('shop');
  const [query, setQuery] = useState('');
  const [stuck, setStuck] = useState(false);
  const { selectedRecipes, household, items } = useAppState();
  const dockRef = useRef<HTMLDivElement>(null);

  const units = countUnits(items);
  const totalCents = calculateTotalCents(items);

  // Keep the shopping list pinned just below the budget panel, whatever its height,
  // and give the panel a solid backdrop once it sticks to the top of the screen.
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--summary-h', `${el.offsetHeight}px`);
    const onScroll = () => setStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= 0.5);
    update();
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (typeof ResizeObserver === 'undefined') return () => window.removeEventListener('scroll', onScroll);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const goto = (next: TabId) => {
    setTab(next);
    document.getElementById('planner-main')?.scrollIntoView?.({ block: 'start' });
  };

  const search = (value: string) => {
    setQuery(value);
    setTab('shop');
  };

  return (
    <>
      <a className="skip" href="#planner-main">Skip to main content</a>

      <div className="promo">
        <div className="wrap promo-row">
          <p>Plan meals and groceries for the week, and see your total as you build your list.</p>
          <p className="promo-note">Mock prices in CAD. Tax not included.</p>
        </div>
      </div>

      <header className="masthead">
        <div className="wrap mast-row">
          <a
            className="brand"
            href="#planner-main"
            onClick={(e) => {
              e.preventDefault();
              setTab('shop');
            }}
          >
            <BrandMark />
            <span className="brand-text">
              <strong>Smart Grocery</strong>
              <span>Budget Planner</span>
            </span>
          </a>

          <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); goto('shop'); }}>
            <label className="sr-only" htmlFor="search-input">Search products</label>
            <input
              id="search-input"
              data-testid="search-input"
              type="search"
              placeholder="Search for milk, rice, eggs…"
              autoComplete="off"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button type="submit" aria-label="Search">
              <SearchIcon />
            </button>
          </form>

          <a className="cart-pill" href="#shopping-list" data-testid="cart-pill">
            <CartIcon />
            <span>
              <span data-testid="cart-count">{units} {units === 1 ? 'item' : 'items'}</span>
              <strong data-testid="cart-total">{formatCAD(totalCents)}</strong>
            </span>
          </a>
        </div>
        <div className="tabs-bar">
          <div className="wrap">
            <Tabs
              active={tab}
              onChange={setTab}
              badges={{
                recipes: selectedRecipes.length > 0 ? selectedRecipes.length : undefined,
                household: household.members.length > 1 ? household.members.length : undefined,
              }}
            />
          </div>
        </div>
      </header>

      <section className="intro" aria-labelledby="intro-heading">
        <div className="wrap">
          <h1 id="intro-heading">Plan your week. Stay on budget.</h1>
          <p>Build your list from recipes or the aisles and watch your total update as you go.</p>
        </div>
      </section>

      <div className={`dock${stuck ? ' is-stuck' : ''}`} ref={dockRef}>
        <div className="wrap">
          <BudgetSummary />
        </div>
      </div>

      <main className="wrap layout" id="planner-main">
        <div className="layout__main">
          <div role="tabpanel" id="panel-shop" aria-labelledby="tab-shop" hidden={tab !== 'shop'}>
            <ProductCatalog query={query} onClearSearch={() => setQuery('')} />
          </div>
          <div role="tabpanel" id="panel-recipes" aria-labelledby="tab-recipes" hidden={tab !== 'recipes'}>
            <RecipesPanel onEditHousehold={() => goto('household')} />
          </div>
          <div role="tabpanel" id="panel-household" aria-labelledby="tab-household" hidden={tab !== 'household'}>
            <HouseholdPanel onBrowseRecipes={() => goto('recipes')} />
          </div>
        </div>
        <aside aria-label="Shopping list">
          <ShoppingList />
        </aside>
      </main>

      <MobileBar />

      <footer className="app-footer">
        <div className="wrap">
          <p>
            Prototype with fictional products, prices, recipes and calories. Totals are estimates and exclude tax. No real customer
            data, payments or integrations. Data stays in this browser.
          </p>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Planner />
    </StoreProvider>
  );
}

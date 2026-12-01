import { useState } from 'react';
import { CATEGORIES, PRODUCTS, type Category } from '../data/products';
import { formatCAD } from '../lib/money';
import { matchesQuery } from '../lib/search';
import { MAX_QUANTITY } from '../lib/validation';
import { useAppDispatch, useAppState } from '../state/store';

type Filter = 'All' | Category;

interface Props {
  /** Text from the header search box. Empty shows every product. */
  query?: string;
  onClearSearch?: () => void;
}

export function ProductCatalog({ query = '', onClearSearch }: Props) {
  const [filter, setFilter] = useState<Filter>('All');
  const { items } = useAppState();
  const dispatch = useAppDispatch();

  const visible = PRODUCTS.filter((p) => (filter === 'All' || p.category === filter) && matchesQuery(p, query));
  const quantityOf = (id: string) => items.find((i) => i.productId === id)?.quantity ?? 0;
  const searching = query.trim() !== '';

  return (
    <section className="catalog" aria-labelledby="catalog-heading">
      <div className="section-head">
        <div>
          <h2 id="catalog-heading">Browse products</h2>
          <p className="hint" data-testid="catalog-count" aria-live="polite">
            {searching
              ? `${visible.length} of ${PRODUCTS.length} products match “${query.trim()}”`
              : `Showing ${visible.length} of ${PRODUCTS.length} products`}
          </p>
        </div>
        {searching && onClearSearch && (
          <button type="button" className="btn btn--small" data-testid="clear-search" onClick={onClearSearch}>
            Clear search
          </button>
        )}
      </div>

      <div className="chips" role="group" aria-label="Filter by category">
        {(['All', ...CATEGORIES] as Filter[]).map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${filter === c ? ' chip--active' : ''}`}
            aria-pressed={filter === c}
            data-testid={`filter-${c}`}
            onClick={() => setFilter(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="empty" data-testid="no-products">
          No products match your search{filter !== 'All' ? ` in ${filter}` : ''}. Try a different word or choose another category.
        </p>
      ) : (
        <ul className="grid" data-testid="product-grid">
          {visible.map((p) => {
            const inList = quantityOf(p.id);
            return (
              <li key={p.id} className={`card${inList > 0 ? ' card--in-list' : ''}`} data-testid={`product-${p.id}`}>
                <div className="card__emoji">
                  <span aria-hidden="true">{p.emoji}</span>
                  {inList > 0 && <span className="card__flag">In list</span>}
                </div>
                <div className="card__body">
                  <span className="tag">{p.category}</span>
                  <h3 className="card__name">{p.name}</h3>
                  <p className="card__meta">{p.unit}</p>
                </div>
                <div className="card__footer">
                  <span className="card__price">{formatCAD(p.priceCents)}</span>
                  {inList > 0 ? (
                    <div className="stepper stepper--pill" role="group" aria-label={`${p.name} quantity in list`}>
                      <button
                        type="button"
                        className="stepper__btn"
                        data-testid={`card-dec-${p.id}`}
                        aria-label={`Remove one ${p.name} from list`}
                        onClick={() =>
                          dispatch(
                            inList <= 1
                              ? { type: 'REMOVE_ITEM', productId: p.id }
                              : { type: 'SET_QUANTITY', productId: p.id, quantity: inList - 1 },
                          )
                        }
                      >
                        −
                      </button>
                      <span className="stepper__value" data-testid={`card-qty-${p.id}`}>{inList}</span>
                      <button
                        type="button"
                        className="stepper__btn"
                        data-testid={`add-${p.id}`}
                        aria-label={`Add one more ${p.name} to list`}
                        disabled={inList >= MAX_QUANTITY}
                        onClick={() => dispatch({ type: 'ADD_ITEM', productId: p.id })}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--primary btn--pill"
                      data-testid={`add-${p.id}`}
                      aria-label={`Add ${p.name} to list`}
                      onClick={() => dispatch({ type: 'ADD_ITEM', productId: p.id })}
                    >
                      <span aria-hidden="true">＋</span> Add
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

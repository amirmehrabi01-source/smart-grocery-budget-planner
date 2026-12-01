import { calculateTotalCents, countUnits } from '../lib/budget';
import { findCheaperAlternative } from '../lib/alternatives';
import { formatCAD } from '../lib/money';
import { MAX_QUANTITY } from '../lib/validation';
import { getProduct } from '../data/products';
import { useAppDispatch, useAppState } from '../state/store';

export function ShoppingList() {
  const { items, household, recipeQty, selectedRecipes } = useAppState();
  const dispatch = useAppDispatch();
  const totalCents = calculateTotalCents(items);
  const fromRecipes = selectedRecipes.some((s) => s.inList);

  return (
    <section id="shopping-list" className="list" aria-labelledby="list-heading">
      <div className="list__header">
        <h2 id="list-heading">
          Shopping list <span className="count" data-testid="item-count">{countUnits(items)}</span>
        </h2>
        {items.length > 0 && (
          <button type="button" className="btn btn--link" data-testid="clear-list" onClick={() => dispatch({ type: 'CLEAR_LIST' })}>
            Clear list
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="empty" data-testid="empty-list">
          Your list is empty. Add products from the catalog to estimate your weekly total.
        </p>
      ) : (
        <ul className="list__items">
          {items.map(({ productId, quantity }) => {
            const product = getProduct(productId);
            if (!product) return null;
            const alternative = findCheaperAlternative(productId, quantity, household);
            const forRecipe = fromRecipes && (recipeQty[productId] ?? 0) > 0;
            return (
              <li key={productId} className="row" data-testid={`list-item-${productId}`}>
                <span className="row__emoji" aria-hidden="true">{product.emoji}</span>
                <div className="row__info">
                  <span className="row__name">{product.name}</span>
                  <span className="row__meta">
                    {formatCAD(product.priceCents)} each{forRecipe && <span className="row__recipe" data-testid={`recipe-flag-${productId}`}> · for recipes</span>}
                  </span>
                </div>
                <span className="row__total" data-testid={`line-total-${productId}`}>
                  {formatCAD(product.priceCents * quantity)}
                </span>
                <div className="stepper stepper--small" role="group" aria-label={`Quantity for ${product.name}`}>
                  <button
                    type="button"
                    className="stepper__btn"
                    aria-label={`Decrease quantity of ${product.name}`}
                    data-testid={`dec-${productId}`}
                    disabled={quantity <= 1}
                    onClick={() => dispatch({ type: 'SET_QUANTITY', productId, quantity: quantity - 1 })}
                  >
                    −
                  </button>
                  <span className="stepper__value" data-testid={`qty-${productId}`} aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    className="stepper__btn"
                    aria-label={`Increase quantity of ${product.name}`}
                    data-testid={`inc-${productId}`}
                    disabled={quantity >= MAX_QUANTITY}
                    onClick={() => dispatch({ type: 'SET_QUANTITY', productId, quantity: quantity + 1 })}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn--link row__remove"
                  aria-label={`Remove ${product.name} from list`}
                  data-testid={`remove-${productId}`}
                  onClick={() => dispatch({ type: 'REMOVE_ITEM', productId })}
                >
                  Remove
                </button>
                {alternative && (
                  <div className="row__swap" data-testid={`swap-${productId}`}>
                    <span>
                      <strong>Save {formatCAD(alternative.savingsCents)}</strong> with {alternative.product.name} ({formatCAD(alternative.product.priceCents)})
                    </span>
                    <button
                      type="button"
                      className="btn btn--small btn--outline"
                      data-testid={`swap-btn-${productId}`}
                      aria-label={`Swap ${product.name} for ${alternative.product.name}`}
                      onClick={() => dispatch({ type: 'SWAP_ITEM', fromId: productId, toId: alternative.product.id })}
                    >
                      Swap
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="list__total">
        <span>Estimated total</span>
        <strong data-testid="list-total">{formatCAD(totalCents)}</strong>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { ITEM_DEFS, SHOP_CATALOG } from '../engine/PlayerState.js';
import './ShopUI.css';

const SHOP_CATEGORIES = [...new Set(SHOP_CATALOG.map(l => l.category))];

export default function ShopUI({ playerState, onClose, onBuy }) {
  const [cat, setCat]         = useState(SHOP_CATEGORIES[0]);
  const [selected, setSelected] = useState(null);
  const [qty, setQty]         = useState(1);

  const listings = SHOP_CATALOG.filter(l => l.category === cat);
  const sel = selected ? SHOP_CATALOG.find(l => l.itemId === selected) : null;
  const selDef = sel ? ITEM_DEFS[sel.itemId] : null;
  const totalCost = sel ? sel.buyPrice * qty : 0;
  const canAfford = playerState.gold >= totalCost;

  return (
    <div className="shop-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="shop-panel">
        <div className="shop-header">
          <span>🏪 Shop</span>
          <div className="shop-gold">💰 {playerState.gold} gold</div>
          <button className="shop-close" onClick={onClose}>✕</button>
        </div>

        <div className="shop-tabs">
          {SHOP_CATEGORIES.map(c => (
            <button
              key={c}
              className={`shop-tab ${cat === c ? 'active' : ''}`}
              onClick={() => { setCat(c); setSelected(null); setQty(1); }}
            >
              {c === 'Consumables' ? '🫐' : c === 'Weapons' ? '⚔️' : c === 'Armor' ? '🛡️' : c === 'Seeds' ? '🌱' : '📦'} {c}
            </button>
          ))}
        </div>

        <div className="shop-body">
          <div className="shop-grid">
            {listings.map(listing => {
              const def = ITEM_DEFS[listing.itemId];
              if (!def) return null;
              const isSelected = selected === listing.itemId;
              return (
                <button
                  key={listing.itemId}
                  className={`shop-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => { setSelected(isSelected ? null : listing.itemId); setQty(1); }}
                >
                  <span className="shop-item-icon">{def.icon}</span>
                  <span className="shop-item-name">{def.name}</span>
                  <span className="shop-item-price">💰 {listing.buyPrice}g</span>
                </button>
              );
            })}
          </div>

          {sel && selDef && (
            <div className="shop-detail">
              <div className="shop-detail-icon">{selDef.icon}</div>
              <div className="shop-detail-name">{selDef.name}</div>
              {selDef.weapon && (
                <div className="shop-detail-stat">⚔ Damage: +{selDef.weapon.damage}</div>
              )}
              {selDef.armor && (
                <div className="shop-detail-stat">🛡 Defense: +{selDef.armor.defense}</div>
              )}
              {selDef.effect && (
                <div className="shop-detail-stat">
                  {selDef.effect.hp && `❤ +${selDef.effect.hp} HP  `}
                  {selDef.effect.stamina && `⚡ +${selDef.effect.stamina} Stamina  `}
                  {selDef.effect.mana && `🔮 +${selDef.effect.mana} Mana`}
                </div>
              )}
              {selDef.isPlantable && (
                <div className="shop-detail-stat">🌱 Can be planted — grows over time</div>
              )}

              <div className="shop-qty-row">
                <label>Qty:</label>
                <button className="shop-qty-btn" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span className="shop-qty-val">{qty}</span>
                <button className="shop-qty-btn" onClick={() => setQty(qty + 1)}>+</button>
              </div>

              <div className={`shop-total ${canAfford ? '' : 'cant-afford'}`}>
                Total: 💰 {totalCost}g
                {!canAfford && <span className="shop-warn"> (not enough gold)</span>}
              </div>

              <button
                className="shop-buy-btn"
                disabled={!canAfford}
                onClick={() => { onBuy(sel.itemId, qty); setQty(1); }}
              >
                Buy {qty}× {selDef.name}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

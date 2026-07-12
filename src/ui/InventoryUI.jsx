import { useState } from 'react';
import { ITEM_DEFS } from '../engine/PlayerState.js';
import './InventoryUI.css';

export default function InventoryUI({ playerState, onClose, onUse, onEquip, onSell }) {
  const [tab, setTab]       = useState('items');
  const [selected, setSelected] = useState(null);

  const inv = playerState.inventory;
  const weapons = inv.filter(i => ITEM_DEFS[i.itemId]?.weapon);
  const consumables = inv.filter(i => ITEM_DEFS[i.itemId]?.effect || ITEM_DEFS[i.itemId]?.isRune || ITEM_DEFS[i.itemId]?.isPlantable);
  const resources = inv.filter(i => {
    const d = ITEM_DEFS[i.itemId];
    return d && !d.weapon && !d.effect && !d.armor && !d.isRune && !d.isPlantable;
  });

  const items = tab === 'weapons' ? weapons : tab === 'consumables' ? consumables : resources;
  const sel = selected ? inv.find(i => i.id === selected) : null;
  const selDef = sel ? ITEM_DEFS[sel.itemId] : null;

  return (
    <div className="inv-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="inv-panel">
        <div className="inv-header">
          <span>🎒 Inventory</span>
          <div className="inv-gold">💰 {playerState.gold} gold</div>
          <button className="inv-close" onClick={onClose}>✕</button>
        </div>

        <div className="inv-tabs">
          {['items','weapons','consumables'].map(t => (
            <button key={t} className={`inv-tab ${tab===t?'active':''}`} onClick={() => setTab(t)}>
              {t === 'items' ? '📦 Resources' : t === 'weapons' ? '⚔️ Weapons' : '🫐 Consumables'}
            </button>
          ))}
        </div>

        <div className="inv-body">
          <div className="inv-grid">
            {items.length === 0 && <p className="inv-empty">Nothing here</p>}
            {items.map(item => {
              const def = ITEM_DEFS[item.itemId];
              const isEquipped = playerState.equippedWeapon === item.itemId || playerState.equippedSeed === item.itemId;
              return (
                <button
                  key={item.id}
                  className={`inv-item ${selected === item.id ? 'selected' : ''} ${isEquipped ? 'equipped' : ''}`}
                  onClick={() => setSelected(selected === item.id ? null : item.id)}
                >
                  <span className="inv-icon">{def?.icon || '?'}</span>
                  <span className="inv-name">{def?.name || item.itemId}</span>
                  {item.qty > 1 && <span className="inv-qty">×{item.qty}</span>}
                  {isEquipped && <span className="inv-eq-badge">EQ</span>}
                </button>
              );
            })}
          </div>

          {sel && selDef && (
            <div className="inv-detail">
              <div className="inv-detail-icon">{selDef.icon}</div>
              <div className="inv-detail-name">{selDef.name}</div>
              <div className="inv-detail-qty">Qty: {sel.qty}</div>
              {selDef.weapon && (
                <div className="inv-detail-stat">⚔ Damage: +{selDef.weapon.damage}</div>
              )}
              {selDef.armor && (
                <div className="inv-detail-stat">🛡 Defense: +{selDef.armor.defense}</div>
              )}
              {selDef.effect && (
                <div className="inv-detail-stat">
                  {selDef.effect.hp && `❤ +${selDef.effect.hp} HP  `}
                  {selDef.effect.stamina && `⚡ +${selDef.effect.stamina} Stamina`}
                </div>
              )}
              <div className="inv-detail-price">💰 Sell: {selDef.sellPrice}g each</div>
              <div className="inv-detail-actions">
                {(selDef.effect || selDef.isRune) && (
                  <button className="inv-btn use" onClick={() => onUse(sel.id)}>Use</button>
                )}
                {selDef.weapon && (
                  <button className="inv-btn equip" onClick={() => onEquip(sel.itemId)}>
                    {playerState.equippedWeapon === sel.itemId ? 'Unequip' : 'Equip'}
                  </button>
                )}
                {selDef.isPlantable && (
                  <button className="inv-btn equip" onClick={() => onUse(sel.id)}>
                    {playerState.equippedSeed === sel.itemId ? 'Unequip' : 'Equip'}
                  </button>
                )}
                <button className="inv-btn sell" onClick={() => onSell(sel.itemId, 1)}>
                  Sell 1
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="inv-stats">
          <div className="inv-stat"><span>❤</span> {Math.ceil(playerState.stats.hp)}/{playerState.stats.maxHp}</div>
          <div className="inv-stat"><span>⚡</span> {Math.ceil(playerState.stats.stamina)}/{playerState.stats.maxStamina}</div>
          <div className="inv-stat"><span>🔮</span> {Math.ceil(playerState.stats.mana)}/{playerState.stats.maxMana}</div>
          <div className="inv-stat"><span>⚔</span> {playerState.weaponDamage}</div>
          <div className="inv-stat"><span>🛡</span> {playerState.stats.defense}</div>
          <div className="inv-stat"><span>⭐</span> Lv.{playerState.stats.level}</div>
          <div className="inv-stat"><span>✨</span> {playerState.stats.xp} XP</div>
        </div>
      </div>
    </div>
  );
}

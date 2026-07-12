import { useState, useRef, useEffect } from 'react';
import './CharacterSelect.css';

const SPAWN_POINTS = [
  { id: 'village',  label: 'Village Center', x: 0,    y: 0,    desc: 'Safe starting area with NPCs' },
  { id: 'forest',   label: 'Dark Forest',    x: -800, y: -600, desc: 'Dangerous but rich in resources' },
  { id: 'dungeon',  label: 'Dungeon Gate',   x: 600,  y: 400,  desc: 'High risk, high reward' },
  { id: 'plains',   label: 'Open Plains',    x: 400,  y: -400, desc: 'Peaceful farming area' },
];

export default function CharacterSelect({ onStart }) {
  const [name, setName]   = useState(() => localStorage.getItem('rpg_name') || '');
  const [spawn, setSpawn] = useState('village');
  const [err, setErr]     = useState('');

  const handleStart = () => {
    const n = name.trim();
    if (!n) { setErr('Enter a name'); return; }
    if (n.length < 2 || n.length > 16) { setErr('Name must be 2–16 characters'); return; }
    localStorage.setItem('rpg_name', n);
    const sp = SPAWN_POINTS.find(s => s.id === spawn);
    onStart({ name: n, spawnX: sp.x, spawnY: sp.y });
  };

  return (
    <div className="cs-root">
      <div className="cs-panel">
        <h1 className="cs-title">⚔ Shadow RPG</h1>
        <p className="cs-sub">An infinite world built by players</p>

        <div className="cs-section">
          <label className="cs-label">Character Name</label>
          <input
            className="cs-input"
            value={name}
            onChange={e => { setName(e.target.value); setErr(''); }}
            onKeyDown={e => e.key === 'Enter' && handleStart()}
            placeholder="Enter your name..."
            maxLength={16}
            autoFocus
          />
          {err && <p className="cs-err">{err}</p>}
        </div>

        <div className="cs-section">
          <label className="cs-label">Spawn Location</label>
          <div className="cs-spawns">
            {SPAWN_POINTS.map(sp => (
              <button
                key={sp.id}
                className={`cs-spawn ${spawn === sp.id ? 'active' : ''}`}
                onClick={() => setSpawn(sp.id)}
              >
                <span className="cs-spawn-name">{sp.label}</span>
                <span className="cs-spawn-desc">{sp.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <button className="cs-start" onClick={handleStart}>
          Enter World →
        </button>

        <p className="cs-hint">
          WASD: Move &nbsp;|&nbsp; Space: Attack &nbsp;|&nbsp; B: Build &nbsp;|&nbsp; I: Inventory &nbsp;|&nbsp; K: Skills
        </p>
      </div>
    </div>
  );
}

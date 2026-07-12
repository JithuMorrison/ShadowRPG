import { useEffect, useRef, useState } from 'react';
import { Game } from './engine/Game.js';
import CharacterSelect from './ui/CharacterSelect.jsx';
import InventoryUI from './ui/InventoryUI.jsx';
import SkillsUI from './ui/SkillsUI.jsx';
import ShopUI from './ui/ShopUI.jsx';
import MapUI from './ui/MapUI.jsx';
import AdminDashboard from './ui/AdminDashboard.jsx';
import './App.css';

// Route: /admin → admin dashboard
const isAdmin = window.location.pathname === '/admin';

export default function App() {
  if (isAdmin) return <AdminDashboard />;

  const canvasRef    = useRef(null);
  const gameRef      = useRef(null);
  const [phase, setPhase]         = useState('select');   // select | loading | playing
  const [buildOpen, setBuildOpen] = useState(false);
  const [showInv, setShowInv]     = useState(false);
  const [showSkills, setShowSkills] = useState(false);
  const [showShop, setShowShop]   = useState(false);
  const [showMap, setShowMap]     = useState(false);
  const [playerState, setPlayerState] = useState(null);
  const [allSkills, setAllSkills]     = useState([]);
  const psRef = useRef(null); // live ref to playerState for callbacks

  // Sync psRef
  useEffect(() => { psRef.current = playerState; }, [playerState]);

  const handleStart = ({ name, spawnX, spawnY }) => {
    setPhase('loading');
    const canvas = canvasRef.current;
    const game = new Game(canvas);
    gameRef.current = game;

    // Game notifies React of state changes
    game.onPlayerStateChange = (ps) => {
      setPlayerState({ ...ps }); // shallow clone to trigger re-render
    };
    game.onSkillsUpdate = (skills) => setAllSkills(skills);
    game.onBuildToggle  = (open)   => setBuildOpen(open);

    game.init({ name, spawnX, spawnY })
      .then(() => {
        setPhase('playing');
        canvas.focus();
        game.start();
      })
      .catch(err => {
        console.error(err);
        setPhase('select');
      });

    return () => game.destroy();
  };

  // Keyboard shortcuts for UI panels
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = e => {
      if (e.code === 'KeyI') { setShowInv(v => !v);     setShowShop(false); setShowMap(false); game?.clearKeys(); }
      if (e.code === 'KeyK') { setShowSkills(v => !v);  setShowShop(false); setShowMap(false); game?.clearKeys(); }
      if (e.code === 'KeyP') { setShowShop(v => !v);    setShowInv(false); setShowSkills(false); setShowMap(false); game?.clearKeys(); }
      if (e.code === 'KeyV' || (e.code === 'KeyM' && !psRef.current?.equippedSeed)) {
        setShowMap(v => !v); setShowInv(false); setShowSkills(false); setShowShop(false); game?.clearKeys();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const game = gameRef.current;

  return (
    <div className="root">
      {phase === 'select' && <CharacterSelect onStart={handleStart} />}

      {phase === 'loading' && (
        <div className="overlay">
          <div className="spinner" />
          <span>Loading world...</span>
        </div>
      )}

      <canvas ref={canvasRef} className="game-canvas" tabIndex={0} />

      {phase === 'playing' && (
        <>
          {/* Build toggle */}
          <button
            className={`build-btn ${buildOpen ? 'open' : ''}`}
            onClick={() => { game?.buildBar?.toggle(); setBuildOpen(game?.buildBar?.open); canvasRef.current?.focus(); }}
            title="Build (B)"
          >
            {buildOpen ? '✕' : '🔨'}
          </button>

          {/* Inventory button */}
          <button className="hud-btn inv-btn-ui" onClick={() => { setShowInv(v => !v); setShowShop(false); game?.clearKeys(); }} title="Inventory (I)">
            🎒
          </button>

          {/* Skills button */}
          <button className="hud-btn skills-btn-ui" onClick={() => { setShowSkills(v => !v); setShowShop(false); game?.clearKeys(); }} title="Skills (K)">
            ⚡
          </button>

          {/* Shop button */}
          <button className="hud-btn shop-btn-ui" onClick={() => { setShowShop(v => !v); setShowInv(false); setShowSkills(false); setShowMap(false); game?.clearKeys(); }} title="Shop (P)">
            🏪
          </button>

          {/* Map button */}
          <button className="hud-btn map-btn-ui" onClick={() => { setShowMap(v => !v); setShowInv(false); setShowSkills(false); setShowShop(false); game?.clearKeys(); }} title="Map & Loaded Areas (V / M)">
            🗺️
          </button>

          {/* Inventory panel */}
          {showInv && playerState && (
            <InventoryUI
              playerState={psRef.current}
              onClose={() => setShowInv(false)}
              onUse={itemId => { game?.useItem(itemId); setShowInv(false); }}
              onEquip={itemId => { game?.equipWeapon(itemId); }}
              onSell={(itemId, qty) => { game?.sellItem(itemId, qty); }}
            />
          )}

          {/* Skills panel */}
          {showSkills && playerState && (
            <SkillsUI
              playerState={psRef.current}
              allSkills={allSkills}
              onClose={() => setShowSkills(false)}
              onUse={skillId => { game?.useSkill(skillId); }}
              onSuggest={skill => { game?.suggestSkill(skill); }}
            />
          )}

          {/* Shop panel */}
          {showShop && playerState && (
            <ShopUI
              playerState={psRef.current}
              onClose={() => setShowShop(false)}
              onBuy={(itemId, qty) => { game?.buyShopItem(itemId, qty); }}
            />
          )}

          {/* Map panel */}
          {showMap && playerState && (
            <MapUI
              game={gameRef.current}
              playerState={psRef.current}
              onClose={() => setShowMap(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

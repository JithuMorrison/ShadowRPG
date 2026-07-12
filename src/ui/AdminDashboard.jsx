import { useState, useEffect } from 'react';
import './AdminDashboard.css';

const API = `http://${window.location.hostname}:3001/api`;

function useAdmin(pass) {
  const headers = { 'Content-Type': 'application/json', 'X-Admin-Pass': pass };
  const get  = path => fetch(`${API}${path}`, { headers }).then(r => r.json());
  const post = (path, body) => fetch(`${API}/admin/${path}`, { method: 'POST', headers, body: JSON.stringify(body) }).then(r => r.json());
  return { get, post };
}

export default function AdminDashboard() {
  const [pass, setPass]         = useState(localStorage.getItem('rpg_admin_pass') || '');
  const [authed, setAuthed]     = useState(false);
  const [tab, setTab]           = useState('overview');
  const [data, setData]         = useState({});
  const [status, setStatus]     = useState('');
  const api = useAdmin(pass);

  const login = async () => {
    const res = await api.get('/suggestions');
    if (res.error) { setStatus('Wrong password'); return; }
    localStorage.setItem('rpg_admin_pass', pass);
    setAuthed(true);
    loadAll();
  };

  const loadAll = async () => {
    const [players, suggestions, skills, land, economy, serverStatus] = await Promise.all([
      api.get('/players'), api.get('/suggestions'), api.get('/skills'),
      api.get('/land'), api.get('/economy'), api.get('/status'),
    ]);
    setData({ players, suggestions, skills, land, economy, serverStatus });
  };

  const action = async (act, body) => {
    const res = await api.post(act, body);
    setStatus(res.ok ? '✓ Done' : `Error: ${res.error}`);
    setTimeout(() => setStatus(''), 3000);
    loadAll();
  };

  if (!authed) {
    return (
      <div className="adm-login">
        <div className="adm-login-box">
          <h2>🛡 Admin Dashboard</h2>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && login()} placeholder="Admin password..." />
          <button onClick={login}>Login</button>
          {status && <p className="adm-err">{status}</p>}
        </div>
      </div>
    );
  }

  const tabs = ['overview','players','skills','suggestions','land','economy'];

  return (
    <div className="adm-root">
      <div className="adm-sidebar">
        <div className="adm-logo">🛡 Admin</div>
        {tabs.map(t => (
          <button key={t} className={`adm-nav ${tab===t?'active':''}`} onClick={() => { setTab(t); loadAll(); }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        {status && <div className="adm-status">{status}</div>}
      </div>

      <div className="adm-content">
        {tab === 'overview' && <Overview data={data} />}
        {tab === 'players'  && <Players  data={data} action={action} />}
        {tab === 'skills'   && <Skills   data={data} action={action} />}
        {tab === 'suggestions' && <Suggestions data={data} action={action} />}
        {tab === 'land'     && <Land     data={data} action={action} />}
        {tab === 'economy'  && <Economy  data={data} action={action} />}
      </div>
    </div>
  );
}

function Overview({ data }) {
  const s = data.serverStatus || {};
  const players = data.players || [];
  return (
    <div className="adm-section">
      <h2>Overview</h2>
      <div className="adm-cards">
        <Card label="Online" value={s.online || 0} icon="🟢" />
        <Card label="Total Players" value={s.players || 0} icon="👥" />
        <Card label="Pending Skills" value={(data.skills?.pending || []).length} icon="⏳" />
        <Card label="Pending Suggestions" value={(data.suggestions || []).filter(s=>s.status==='pending').length} icon="💡" />
        <Card label="Land Owned" value={Object.keys(data.land || {}).length} icon="🗺" />
        <Card label="Market Listings" value={(data.economy?.market || []).length} icon="🏪" />
      </div>
      <h3>Top Players</h3>
      <table className="adm-table">
        <thead><tr><th>Name</th><th>Level</th><th>Gold</th><th>Skills</th><th>Land</th></tr></thead>
        <tbody>
          {players.sort((a,b) => b.level - a.level).slice(0,10).map(p => (
            <tr key={p.id}>
              <td>{p.name}</td><td>{p.level}</td><td>{p.gold}g</td>
              <td>{p.skills?.length || 0}</td><td>{p.ownedLand}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Players({ data, action }) {
  const [giveGold, setGiveGold] = useState({});
  const players = data.players || [];
  return (
    <div className="adm-section">
      <h2>Players ({players.length})</h2>
      <table className="adm-table">
        <thead><tr><th>Name</th><th>Level</th><th>Gold</th><th>Skills</th><th>Actions</th></tr></thead>
        <tbody>
          {players.map(p => (
            <tr key={p.id}>
              <td>{p.name}</td><td>{p.level}</td><td>{p.gold}g</td>
              <td>{(p.skills||[]).join(', ') || '—'}</td>
              <td>
                <div className="adm-row-actions">
                  <input type="number" placeholder="Gold" value={giveGold[p.id]||''} style={{width:60}}
                    onChange={e => setGiveGold({...giveGold, [p.id]: +e.target.value})} />
                  <button onClick={() => action('give_gold', { playerId: p.id, amount: giveGold[p.id]||0 })}>Give Gold</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Skills({ data, action }) {
  const pending  = (data.skills?.pending  || []);
  const approved = (data.skills?.approved || []);
  return (
    <div className="adm-section">
      <h2>Skills</h2>
      <h3>Pending ({pending.length})</h3>
      {pending.map(s => (
        <div key={s.id} className="adm-card-item">
          <div><strong>{s.name}</strong> [{s.type}] — {s.description}</div>
          <div className="adm-meta">Mana: {s.manaCost} | CD: {s.cooldown}s | By: {s.submittedBy?.slice(0,8)}</div>
          <div className="adm-actions">
            <button className="approve" onClick={() => action('approve_skill', { id: s.id })}>✓ Approve</button>
            <button className="reject"  onClick={() => action('reject_skill',  { id: s.id })}>✕ Reject</button>
          </div>
        </div>
      ))}
      <h3>Approved ({approved.length})</h3>
      {approved.map(s => (
        <div key={s.id} className="adm-card-item approved">
          <strong>{s.name}</strong> [{s.type}] — {s.description}
        </div>
      ))}
    </div>
  );
}

function Suggestions({ data, action }) {
  const pending = (data.suggestions || []).filter(s => s.status === 'pending');
  const done    = (data.suggestions || []).filter(s => s.status !== 'pending');
  return (
    <div className="adm-section">
      <h2>Suggestions</h2>
      <h3>Pending ({pending.length})</h3>
      {pending.map(s => (
        <div key={s.id} className="adm-card-item">
          <div><strong>[{s.type}]</strong> {JSON.stringify(s.data)}</div>
          <div className="adm-meta">By: {s.submittedBy?.slice(0,8)} | {new Date(s.createdAt).toLocaleDateString()}</div>
          <div className="adm-actions">
            <button className="approve" onClick={() => action('approve_suggestion', { id: s.id })}>✓ Approve</button>
            <button className="reject"  onClick={() => action('reject_suggestion',  { id: s.id })}>✕ Reject</button>
          </div>
        </div>
      ))}
      <h3>Resolved ({done.length})</h3>
      {done.slice(0,20).map(s => (
        <div key={s.id} className={`adm-card-item ${s.status}`}>
          [{s.type}] {s.status} — {JSON.stringify(s.data).slice(0,80)}
        </div>
      ))}
    </div>
  );
}

function Land({ data, action }) {
  const entries = Object.entries(data.land || {});
  return (
    <div className="adm-section">
      <h2>Land Ownership ({entries.length} tiles)</h2>
      <div className="adm-form-row">
        <label>Price per tile (gold):</label>
        <input type="number" id="land-price" defaultValue={10} style={{width:80}} />
        <button onClick={() => action('set_land_price', { price: +document.getElementById('land-price').value })}>Set Price</button>
      </div>
      <table className="adm-table">
        <thead><tr><th>Tile</th><th>Owner</th><th>Price Paid</th><th>Date</th></tr></thead>
        <tbody>
          {entries.slice(0,50).map(([key, val]) => (
            <tr key={key}>
              <td>{key}</td><td>{val.ownerId?.slice(0,8)}</td>
              <td>{val.price}g</td><td>{new Date(val.purchasedAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Economy({ data, action }) {
  const market = data.economy?.market || [];
  return (
    <div className="adm-section">
      <h2>Market ({market.length} listings)</h2>
      <table className="adm-table">
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Seller</th><th>Listed</th></tr></thead>
        <tbody>
          {market.map(l => (
            <tr key={l.id}>
              <td>{l.itemId}</td><td>{l.qty}</td><td>{l.askPrice}g</td>
              <td>{l.sellerId?.slice(0,8)}</td><td>{new Date(l.listedAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Card({ label, value, icon }) {
  return (
    <div className="adm-stat-card">
      <div className="adm-stat-icon">{icon}</div>
      <div className="adm-stat-val">{value}</div>
      <div className="adm-stat-label">{label}</div>
    </div>
  );
}

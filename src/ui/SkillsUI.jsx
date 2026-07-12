import { useState } from 'react';
import './SkillsUI.css';

const SKILL_ICONS = {
  magic: '🔮', aura: '✨', passive: '🌟', attack: '⚔️',
};

export default function SkillsUI({ playerState, allSkills, onClose, onUse, onSuggest }) {
  const [tab, setTab]   = useState('mine');
  const [form, setForm] = useState({ name: '', type: 'magic', description: '', manaCost: 20, cooldown: 5 });
  const [sent, setSent] = useState(false);

  const mySkills  = allSkills.filter(s => playerState.hasSkill(s.id));
  const allAvail  = allSkills.filter(s => !playerState.hasSkill(s.id));

  const handleSuggest = () => {
    if (!form.name.trim() || !form.description.trim()) return;
    onSuggest(form);
    setSent(true);
    setTimeout(() => setSent(false), 3000);
    setForm({ name: '', type: 'magic', description: '', manaCost: 20, cooldown: 5 });
  };

  return (
    <div className="sk-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sk-panel">
        <div className="sk-header">
          <span>⚡ Skills & Powers</span>
          <button className="sk-close" onClick={onClose}>✕</button>
        </div>

        <div className="sk-tabs">
          {['mine','all','suggest'].map(t => (
            <button key={t} className={`sk-tab ${tab===t?'active':''}`} onClick={() => setTab(t)}>
              {t === 'mine' ? '⭐ My Skills' : t === 'all' ? '📖 All Skills' : '💡 Suggest'}
            </button>
          ))}
        </div>

        {tab === 'mine' && (
          <div className="sk-list">
            {mySkills.length === 0 && (
              <p className="sk-empty">No skills yet. Defeat enemies with skills to learn them!</p>
            )}
            {mySkills.map(skill => (
              <SkillCard key={skill.id} skill={skill} owned onUse={() => onUse(skill.id)}
                isActive={playerState.isEffectActive(skill.id)} />
            ))}
          </div>
        )}

        {tab === 'all' && (
          <div className="sk-list">
            <p className="sk-hint">Defeat a player who has a skill to learn it</p>
            {allAvail.map(skill => (
              <SkillCard key={skill.id} skill={skill} />
            ))}
            {allSkills.length === 0 && <p className="sk-empty">No skills approved yet</p>}
          </div>
        )}

        {tab === 'suggest' && (
          <div className="sk-suggest">
            <p className="sk-hint">Suggest a new skill. Admins review and approve it.</p>
            <label>Name</label>
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Skill name..." />
            <label>Type</label>
            <select value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
              <option value="magic">Magic</option>
              <option value="aura">Aura</option>
              <option value="passive">Passive</option>
              <option value="attack">Attack</option>
            </select>
            <label>Description</label>
            <textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="What does it do?" rows={3} />
            <div className="sk-suggest-row">
              <div>
                <label>Mana Cost</label>
                <input type="number" value={form.manaCost} onChange={e => setForm({...form, manaCost: +e.target.value})} min={0} max={100} />
              </div>
              <div>
                <label>Cooldown (s)</label>
                <input type="number" value={form.cooldown} onChange={e => setForm({...form, cooldown: +e.target.value})} min={1} max={60} />
              </div>
            </div>
            <button className="sk-submit" onClick={handleSuggest} disabled={sent}>
              {sent ? '✓ Submitted!' : 'Submit Suggestion'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SkillCard({ skill, owned, onUse, isActive }) {
  const icon = SKILL_ICONS[skill.type] || '⚡';
  return (
    <div className={`sk-card ${owned ? 'owned' : ''} ${isActive ? 'active' : ''}`}>
      <div className="sk-card-icon">{icon}</div>
      <div className="sk-card-info">
        <div className="sk-card-name">{skill.name}</div>
        <div className="sk-card-desc">{skill.description}</div>
        <div className="sk-card-meta">
          🔮 {skill.manaCost} mana &nbsp;|&nbsp; ⏱ {skill.cooldown}s cooldown
          {skill.damage && ` | ⚔ ${skill.damage} dmg`}
          {skill.heal && ` | ❤ +${skill.heal} HP`}
        </div>
      </div>
      {owned && (
        <button className={`sk-use ${isActive ? 'active' : ''}`} onClick={onUse}>
          {isActive ? 'Active' : 'Use'}
        </button>
      )}
    </div>
  );
}

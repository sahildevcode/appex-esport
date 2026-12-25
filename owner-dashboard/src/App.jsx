import { useEffect, useState } from 'react';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const emptyTop5 = () => [
  { rank: 1, playerName: '', teamName: '', kills: 0, prize: 1000 },
  { rank: 2, playerName: '', teamName: '', kills: 0, prize: 600 },
  { rank: 3, playerName: '', teamName: '', kills: 0, prize: 400 },
  { rank: 4, playerName: '', teamName: '', kills: 0, prize: 200 },
  { rank: 5, playerName: '', teamName: '', kills: 0, prize: 100 }
];

export default function App() {
  const [ownerTab, setOwnerTab] = useState('registrations');
  const [regFilter, setRegFilter] = useState('all'); // all | verified | pending
  const [state, setState] = useState({ matches: [], registrations: [], results: [] });
  const [notice, setNotice] = useState(null);

  const [matchForm, setMatchForm] = useState({
    title: '',
    game: 'BGMI',
    map: 'Erangel',
    mode: 'Squad',
    entryFee: 50,
    prizePool: 2000,
    maxSlots: 100,
    startTime: '',
    roomId: 'TBA',
    roomPass: 'TBA',
    imageUrl: ''
  });

  const [resultForm, setResultForm] = useState({
    matchId: '',
    matchTitle: '',
    game: 'BGMI',
    resultImage: '',
    top5: emptyTop5()
  });

  const fetchState = async () => {
    try {
      const res = await fetch(`${API_BASE}/state`);
      const data = await res.json();
      setState(data);
    } catch {
      // Backend starting
    }
  };

  useEffect(() => {
    fetchState();
    const poll = setInterval(fetchState, 5000);
    return () => clearInterval(poll);
  }, []);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(matchForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create match');
      showNotice('success', `Match "${data.title}" added!`);
      setMatchForm({ ...matchForm, title: '', startTime: '', imageUrl: '' });
      fetchState();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleUpdateRegStatus = async (id, status) => {
    await fetch(`${API_BASE}/registrations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    fetchState();
  };

  const handleDeleteReg = async (id) => {
    await fetch(`${API_BASE}/registrations/${id}`, { method: 'DELETE' });
    fetchState();
  };

  const handleDeleteMatch = async (id) => {
    await fetch(`${API_BASE}/matches/${id}`, { method: 'DELETE' });
    fetchState();
  };

  const handleTop5Change = (idx, field, value) => {
    setResultForm((prev) => {
      const updated = [...prev.top5];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, top5: updated };
    });
  };

  const handlePublishResult = async (e) => {
    e.preventDefault();
    try {
      const selectedMatch = state.matches.find((m) => m.id === resultForm.matchId);
      const validRankings = resultForm.top5
        .filter((r) => r.playerName.trim() !== '')
        .map((r) => ({
          rank: r.rank,
          playerName: r.playerName,
          teamName: r.teamName || 'Solo',
          kills: Number(r.kills) || 0,
          prize: Number(r.prize) || 0
        }));

      const payload = {
        matchId: resultForm.matchId,
        matchTitle: selectedMatch ? selectedMatch.title : resultForm.matchTitle,
        game: selectedMatch ? selectedMatch.game : resultForm.game,
        resultImage: resultForm.resultImage,
        rankings: validRankings
      };

      const res = await fetch(`${API_BASE}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish result');
      showNotice('success', `Result published for ${data.matchTitle}!`);
      setResultForm({ matchId: '', matchTitle: '', game: 'BGMI', resultImage: '', top5: emptyTop5() });
      fetchState();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const filteredRegistrations = state.registrations.filter((r) =>
    regFilter === 'all' ? true : r.status === regFilter
  );

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">
          <span>DUO FINDER</span>
          <span className="brand-badge">OWNER PANEL</span>
        </div>
        <nav className="nav-links">
          <button className={`nav-btn owner-btn ${ownerTab === 'registrations' ? 'active' : ''}`} onClick={() => setOwnerTab('registrations')}>
            Registrations ({state.registrations.length})
          </button>
          <button className={`nav-btn owner-btn ${ownerTab === 'matches' ? 'active' : ''}`} onClick={() => setOwnerTab('matches')}>
            Manage Matches ({state.matches.length})
          </button>
          <button className={`nav-btn owner-btn ${ownerTab === 'results' ? 'active' : ''}`} onClick={() => setOwnerTab('results')}>
            Publish Results
          </button>
        </nav>
      </header>

      <main className="container">
        {notice && <div className={`alert alert-${notice.type}`}>{notice.text}</div>}

        {ownerTab === 'registrations' && (
          <>
            <div className="section-title">
              <h2>Player Registrations</h2>
              <div className="nav-links">
                <button className={`nav-btn ${regFilter === 'all' ? 'active' : ''}`} onClick={() => setRegFilter('all')}>
                  All ({state.registrations.length})
                </button>
                <button className={`nav-btn ${regFilter === 'verified' ? 'active' : ''}`} onClick={() => setRegFilter('verified')}>
                  Verified Only ({state.registrations.filter((r) => r.status === 'verified').length})
                </button>
                <button className={`nav-btn ${regFilter === 'pending' ? 'active' : ''}`} onClick={() => setRegFilter('pending')}>
                  Pending ({state.registrations.filter((r) => r.status === 'pending').length})
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Player / Team</th>
                    <th>Game &amp; UID</th>
                    <th>Phone / UPI</th>
                    <th>Match</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRegistrations.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.playerName}</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{r.teamName}</div>
                      </td>
                      <td>
                        {r.game}
                        <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>UID: {r.inGameId}</div>
                      </td>
                      <td>
                        {r.phone}
                        <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{r.upiId || 'No UPI'}</div>
                      </td>
                      <td>{r.matchTitle}</td>
                      <td>
                        <span className={`status-pill status-${r.status}`}>{r.status}</span>
                      </td>
                      <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button className="btn btn-success" onClick={() => handleUpdateRegStatus(r.id, 'verified')}>Verify</button>
                        <button className="btn btn-danger" onClick={() => handleDeleteReg(r.id)}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {ownerTab === 'matches' && (
          <>
            <form className="form-card" onSubmit={handleCreateMatch}>
              <h3 style={{ marginBottom: '1rem' }}>Add Upcoming Match</h3>
              <div className="form-grid">
                <div className="field">
                  <label>Match Title</label>
                  <input type="text" value={matchForm.title} onChange={(e) => setMatchForm({ ...matchForm, title: e.target.value })} placeholder="Duo Finder BGMI Classic #13" required />
                </div>
                <div className="field">
                  <label>Game</label>
                  <select value={matchForm.game} onChange={(e) => setMatchForm({ ...matchForm, game: e.target.value })}>
                    <option value="BGMI">BGMI</option>
                    <option value="Free Fire">Free Fire</option>
                  </select>
                </div>
                <div className="field">
                  <label>Map</label>
                  <input type="text" value={matchForm.map} onChange={(e) => setMatchForm({ ...matchForm, map: e.target.value })} />
                </div>
                <div className="field">
                  <label>Mode</label>
                  <select value={matchForm.mode} onChange={(e) => setMatchForm({ ...matchForm, mode: e.target.value })}>
                    <option value="Solo">Solo</option>
                    <option value="Duo">Duo</option>
                    <option value="Squad">Squad</option>
                  </select>
                </div>
                <div className="field">
                  <label>Entry Fee (₹)</label>
                  <input type="number" value={matchForm.entryFee} onChange={(e) => setMatchForm({ ...matchForm, entryFee: e.target.value })} />
                </div>
                <div className="field">
                  <label>Prize Pool (₹)</label>
                  <input type="number" value={matchForm.prizePool} onChange={(e) => setMatchForm({ ...matchForm, prizePool: e.target.value })} />
                </div>
                <div className="field">
                  <label>Start Date &amp; Time</label>
                  <input type="datetime-local" value={matchForm.startTime} onChange={(e) => setMatchForm({ ...matchForm, startTime: e.target.value })} required />
                </div>
                <div className="field">
                  <label>Room ID / Pass</label>
                  <input type="text" value={matchForm.roomId} onChange={(e) => setMatchForm({ ...matchForm, roomId: e.target.value })} placeholder="Room ID" />
                </div>
                <div className="field">
                  <label>Match Banner Image (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const dataUrl = await fileToDataUrl(file);
                        setMatchForm({ ...matchForm, imageUrl: dataUrl });
                      }
                    }}
                  />
                </div>
              </div>
              {matchForm.imageUrl && (
                <img src={matchForm.imageUrl} alt="Match preview" style={{ width: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} />
              )}
              <button type="submit" className="btn">Create Match</button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Match</th>
                    <th>Game</th>
                    <th>Start Time</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.matches.map((m) => (
                    <tr key={m.id}>
                      <td>{m.title}</td>
                      <td>{m.game}</td>
                      <td>{new Date(m.startTime).toLocaleString()}</td>
                      <td>{m.status}</td>
                      <td>
                        <button className="btn btn-danger" onClick={() => handleDeleteMatch(m.id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {ownerTab === 'results' && (
          <form className="form-card" style={{ maxWidth: '920px' }} onSubmit={handlePublishResult}>
            <h3 style={{ marginBottom: '1rem' }}>Publish Results (Scoreboard Image + Top 5 Winners)</h3>
            <div className="form-grid">
              <div className="field">
                <label>Select Completed Match</label>
                <select value={resultForm.matchId} onChange={(e) => setResultForm({ ...resultForm, matchId: e.target.value })}>
                  <option value="">-- Custom Match Title --</option>
                  {state.matches.map((m) => (
                    <option key={m.id} value={m.id}>{m.title} ({m.game})</option>
                  ))}
                </select>
              </div>
              {!resultForm.matchId && (
                <div className="field">
                  <label>Match Title</label>
                  <input type="text" value={resultForm.matchTitle} onChange={(e) => setResultForm({ ...resultForm, matchTitle: e.target.value })} required />
                </div>
              )}
              <div className="field">
                <label>Option 1: Upload Full Result / Top 10 Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const dataUrl = await fileToDataUrl(file);
                      setResultForm({ ...resultForm, resultImage: dataUrl });
                    }
                  }}
                />
              </div>
            </div>

            {resultForm.resultImage && (
              <img src={resultForm.resultImage} alt="Result preview" style={{ width: '100%', maxHeight: '240px', objectFit: 'contain', borderRadius: '8px', marginBottom: '1rem', background: '#07090f' }} />
            )}

            <h4 style={{ margin: '1rem 0 0.75rem', color: 'var(--primary)' }}>Option 2: Top 5 Winning Prize &amp; Kills</h4>
            {resultForm.top5.map((row, idx) => (
              <div className="form-grid" key={row.rank} style={{ marginBottom: '0.5rem' }}>
                <div className="field">
                  <label>Rank #{row.rank} Player</label>
                  <input
                    type="text"
                    placeholder={`#${row.rank} Player Name`}
                    value={row.playerName}
                    onChange={(e) => handleTop5Change(idx, 'playerName', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Team</label>
                  <input
                    type="text"
                    placeholder="Team Name"
                    value={row.teamName}
                    onChange={(e) => handleTop5Change(idx, 'teamName', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Kills</label>
                  <input
                    type="number"
                    value={row.kills}
                    onChange={(e) => handleTop5Change(idx, 'kills', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Prize (₹)</label>
                  <input
                    type="number"
                    value={row.prize}
                    onChange={(e) => handleTop5Change(idx, 'prize', e.target.value)}
                  />
                </div>
              </div>
            ))}
            <button type="submit" className="btn" style={{ marginTop: '0.75rem' }}>Publish Result</button>
          </form>
        )}
      </main>
    </div>
  );
}

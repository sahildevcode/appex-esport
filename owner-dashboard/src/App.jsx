import { useEffect, useState } from 'react';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

export default function App() {
  const [ownerTab, setOwnerTab] = useState('registrations');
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
    roomPass: 'TBA'
  });

  const [resultForm, setResultForm] = useState({
    matchId: '',
    matchTitle: '',
    game: 'BGMI',
    playerName: '',
    teamName: '',
    kills: 0,
    prize: 1000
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
      setMatchForm({ ...matchForm, title: '', startTime: '' });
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

  const handlePublishResult = async (e) => {
    e.preventDefault();
    try {
      const selectedMatch = state.matches.find((m) => m.id === resultForm.matchId);
      const payload = {
        matchId: resultForm.matchId,
        matchTitle: selectedMatch ? selectedMatch.title : resultForm.matchTitle,
        game: selectedMatch ? selectedMatch.game : resultForm.game,
        rankings: [
          {
            rank: 1,
            playerName: resultForm.playerName,
            teamName: resultForm.teamName || 'Solo',
            kills: Number(resultForm.kills) || 0,
            prize: Number(resultForm.prize) || 0
          }
        ]
      };
      const res = await fetch(`${API_BASE}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish result');
      showNotice('success', `Result published for ${data.matchTitle}!`);
      setResultForm({ ...resultForm, playerName: '', teamName: '', kills: 0 });
      fetchState();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">
          <span>APPEX ESPORT</span>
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
                {state.registrations.map((r) => (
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
        )}

        {ownerTab === 'matches' && (
          <>
            <form className="form-card" onSubmit={handleCreateMatch}>
              <h3 style={{ marginBottom: '1rem' }}>Add Upcoming Match</h3>
              <div className="form-grid">
                <div className="field">
                  <label>Match Title</label>
                  <input type="text" value={matchForm.title} onChange={(e) => setMatchForm({ ...matchForm, title: e.target.value })} placeholder="Appex BGMI Classic #13" required />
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
              </div>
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
          <form className="form-card" onSubmit={handlePublishResult}>
            <h3 style={{ marginBottom: '1rem' }}>Publish Winner &amp; Rankings</h3>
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
                <label>Winner Player Name</label>
                <input type="text" value={resultForm.playerName} onChange={(e) => setResultForm({ ...resultForm, playerName: e.target.value })} required />
              </div>
              <div className="field">
                <label>Team Name</label>
                <input type="text" value={resultForm.teamName} onChange={(e) => setResultForm({ ...resultForm, teamName: e.target.value })} />
              </div>
              <div className="field">
                <label>Kills</label>
                <input type="number" value={resultForm.kills} onChange={(e) => setResultForm({ ...resultForm, kills: e.target.value })} />
              </div>
              <div className="field">
                <label>Prize Won (₹)</label>
                <input type="number" value={resultForm.prize} onChange={(e) => setResultForm({ ...resultForm, prize: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn">Publish Result</button>
          </form>
        )}
      </main>
    </div>
  );
}

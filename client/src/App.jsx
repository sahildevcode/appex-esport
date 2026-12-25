import { useEffect, useState } from 'react';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

function formatCountdown(isoTime, nowMs) {
  const diff = new Date(isoTime).getTime() - nowMs;
  if (diff <= 0) return 'LIVE / STARTED';
  const totalSec = Math.floor(diff / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}h : ${String(mins).padStart(2, '0')}m : ${String(secs).padStart(2, '0')}s`;
}

export default function App() {
  const [view, setView] = useState('tournaments'); // tournaments | register | results | owner
  const [ownerTab, setOwnerTab] = useState('registrations'); // registrations | matches | results
  const [state, setState] = useState({ matches: [], registrations: [], results: [] });
  const [nowMs, setNowMs] = useState(Date.now());
  const [notice, setNotice] = useState(null);

  // Registration form state
  const [regForm, setRegForm] = useState({
    playerName: '',
    teamName: '',
    game: 'BGMI',
    inGameId: '',
    phone: '',
    upiId: '',
    matchId: ''
  });

  // Owner: New Match form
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

  // Owner: New Result form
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
      if (!regForm.matchId && data.matches.length > 0) {
        const firstUpcoming = data.matches.find((m) => m.status !== 'completed') || data.matches[0];
        setRegForm((prev) => ({ ...prev, matchId: firstUpcoming.id, game: firstUpcoming.game }));
      }
    } catch {
      // Backend might be starting up
    }
  };

  // Auto-poll backend every 5 seconds for live updates
  useEffect(() => {
    fetchState();
    const poll = setInterval(fetchState, 5000);
    return () => clearInterval(poll);
  }, []);

  // Live 1-second countdown ticker
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/registrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      showNotice('success', `Registered ${data.playerName} for ${data.matchTitle}!`);
      setRegForm((prev) => ({ ...prev, playerName: '', teamName: '', inGameId: '', phone: '', upiId: '' }));
      fetchState();
    } catch (err) {
      showNotice('error', err.message);
    }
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

  const upcomingMatches = state.matches.filter((m) => m.status !== 'completed');

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="brand">
          <span>DUO FINDER</span>
          <span className="brand-badge">BGMI • FREE FIRE</span>
        </div>
        <div className="nav-right">
          <nav className="nav-links">
            <button className={`nav-btn ${view === 'tournaments' ? 'active' : ''}`} onClick={() => setView('tournaments')}>
              Tournaments
            </button>
            <button className={`nav-btn ${view === 'register' ? 'active' : ''}`} onClick={() => setView('register')}>
              Join Match
            </button>
            <button className={`nav-btn ${view === 'results' ? 'active' : ''}`} onClick={() => setView('results')}>
              Last Results
            </button>
          </nav>
          <div className="social-links">
            <a
              href="https://www.instagram.com/duo_finder_gaming?cnvx=MWZuMGRsaTZsbWd4MQ=="
              target="_blank"
              rel="noreferrer"
              className="social-icon social-ig"
              title="Instagram"
              aria-label="Instagram"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.1 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
              </svg>
            </a>
            <a
              href="https://youtube.com/@duofindergaming?si=rwDDda86QUNsGkmE"
              target="_blank"
              rel="noreferrer"
              className="social-icon social-yt"
              title="YouTube"
              aria-label="YouTube"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
              </svg>
            </a>
            <a
              href="https://whatsapp.com/channel/0029Vb8aW5Y23n3al8PFGr0o"
              target="_blank"
              rel="noreferrer"
              className="social-icon social-wa"
              title="WhatsApp Channel"
              aria-label="WhatsApp Channel"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.78 14.08c-.24.68-1.4 1.3-1.93 1.38-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.04.9 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.31.4-.44.54-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.12.65-.07.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.34.07.12.07.7-.17 1.38z" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      <main className="container">
        {notice && <div className={`alert alert-${notice.type}`}>{notice.text}</div>}

        <section className="hero">
          <div className="hero-content">
            <h1>Compete. Win. Dominate.</h1>
            <p>
              Daily BGMI &amp; Free Fire custom rooms, instant slot registration, live match countdowns, and verified prize payouts.
            </p>
            <div className="live-pill" style={{ marginTop: '0.85rem' }}>
              <span className="dot" />
              Auto-Updating Live (5s)
            </div>
          </div>
        </section>

        {view === 'tournaments' && (
          <section>
            <div className="section-title">
              <h2>Upcoming Matches ({upcomingMatches.length})</h2>
            </div>
            <div className="grid">
              {upcomingMatches.map((m) => {
                const joinedCount = state.registrations.filter((r) => r.matchId === m.id).length;
                return (
                  <div className="card" key={m.id}>
                    <img
                      className="card-banner"
                      src={m.imageUrl || (m.game === 'BGMI' ? 'images/bgmi-card.png' : 'images/ff-card.png')}
                      alt={`${m.game} tournament banner`}
                    />
                    <div className="card-header">
                      <h3>{m.title}</h3>
                      <span className={`tag ${m.game === 'BGMI' ? 'tag-bgmi' : 'tag-ff'}`}>{m.game}</span>
                    </div>
                    <div className="countdown">Starts in: {formatCountdown(m.startTime, nowMs)}</div>
                    <div className="meta-row">
                      <span>Map / Mode</span>
                      <strong>{m.map} • {m.mode}</strong>
                    </div>
                    <div className="meta-row">
                      <span>Entry Fee / Prize</span>
                      <strong>₹{m.entryFee} / ₹{m.prizePool}</strong>
                    </div>
                    <div className="meta-row">
                      <span>Slots Joined</span>
                      <strong>{joinedCount} / {m.maxSlots}</strong>
                    </div>
                    <div className="meta-row">
                      <span>Room ID / Pass</span>
                      <strong>{m.roomId} / {m.roomPass}</strong>
                    </div>
                    <button
                      className="btn"
                      onClick={() => {
                        setRegForm((prev) => ({ ...prev, matchId: m.id, game: m.game }));
                        setView('register');
                      }}
                    >
                      Join This Match
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {view === 'register' && (
          <section>
            <div className="section-title">
              <h2>Player / Squad Registration</h2>
            </div>
            <form className="form-card" onSubmit={handleRegister}>
              <div className="form-grid">
                <div className="field">
                  <label>Select Match</label>
                  <select
                    value={regForm.matchId}
                    onChange={(e) => {
                      const m = state.matches.find((item) => item.id === e.target.value);
                      setRegForm({ ...regForm, matchId: e.target.value, game: m ? m.game : regForm.game });
                    }}
                    required
                  >
                    {upcomingMatches.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.game} - ₹{m.entryFee})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Player Name</label>
                  <input
                    type="text"
                    placeholder="e.g. AaravOP"
                    value={regForm.playerName}
                    onChange={(e) => setRegForm({ ...regForm, playerName: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Team Name (Optional for Solo)</label>
                  <input
                    type="text"
                    placeholder="e.g. Team Hydra"
                    value={regForm.teamName}
                    onChange={(e) => setRegForm({ ...regForm, teamName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>In-Game ID (UID)</label>
                  <input
                    type="text"
                    placeholder="e.g. 5129485712"
                    value={regForm.inGameId}
                    onChange={(e) => setRegForm({ ...regForm, inGameId: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>WhatsApp / Phone Number</label>
                  <input
                    type="tel"
                    placeholder="10-digit number"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>UPI ID (For Prize Payout)</label>
                  <input
                    type="text"
                    placeholder="name@upi"
                    value={regForm.upiId}
                    onChange={(e) => setRegForm({ ...regForm, upiId: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn">Confirm &amp; Join Match</button>
            </form>
          </section>
        )}

        {view === 'results' && (
          <section>
            <div className="section-title">
              <h2>Last Match Results &amp; Rankings</h2>
            </div>
            {state.results.map((res) => (
              <div className="card" style={{ marginBottom: '1.25rem' }} key={res.id}>
                <div className="card-header">
                  <h3>{res.matchTitle}</h3>
                  <span className={`tag ${res.game === 'BGMI' ? 'tag-bgmi' : 'tag-ff'}`}>{res.game}</span>
                </div>
                {res.resultImage && (
                  <img
                    src={res.resultImage}
                    alt={`${res.matchTitle} scoreboard`}
                    style={{ width: '100%', maxHeight: '360px', objectFit: 'contain', borderRadius: '8px', background: '#07090f' }}
                  />
                )}
                {res.rankings && res.rankings.length > 0 && (
                <div className="table-wrap" style={{ marginBottom: 0 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Player</th>
                        <th>Team</th>
                        <th>Kills</th>
                        <th>Prize Won</th>
                      </tr>
                    </thead>
                    <tbody>
                      {res.rankings.map((r, i) => (
                        <tr key={i}>
                          <td><strong>#{r.rank}</strong></td>
                          <td>{r.playerName}</td>
                          <td>{r.teamName}</td>
                          <td>{r.kills}</td>
                          <td><strong>₹{r.prize}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            ))}
          </section>
        )}

        {view === 'owner' && (
          <section>
            <div className="section-title">
              <h2>Owner Dashboard</h2>
              <div className="nav-links">
                <button className={`nav-btn ${ownerTab === 'registrations' ? 'active' : ''}`} onClick={() => setOwnerTab('registrations')}>
                  Registrations ({state.registrations.length})
                </button>
                <button className={`nav-btn ${ownerTab === 'matches' ? 'active' : ''}`} onClick={() => setOwnerTab('matches')}>
                  Manage Matches ({state.matches.length})
                </button>
                <button className={`nav-btn ${ownerTab === 'results' ? 'active' : ''}`} onClick={() => setOwnerTab('results')}>
                  Publish Results
                </button>
              </div>
            </div>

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
          </section>
        )}
      </main>

      <footer className="footer">
        Duo Finder • Built with React + Express
      </footer>
    </div>
  );
}

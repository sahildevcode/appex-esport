const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const DB_PATH = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Seed initial data so the platform looks ready immediately
function getInitialData() {
  const now = Date.now();
  return {
    matches: [
      {
        id: 'm1',
        title: 'Appex BGMI Erangel Classic #12',
        game: 'BGMI',
        map: 'Erangel',
        mode: 'Squad',
        entryFee: 50,
        prizePool: 2500,
        maxSlots: 100,
        startTime: new Date(now + 2 * 60 * 60 * 1000).toISOString(),
        status: 'upcoming',
        roomId: 'TBA',
        roomPass: 'TBA',
        createdAt: new Date(now).toISOString()
      },
      {
        id: 'm2',
        title: 'Free Fire Bermuda Rush #08',
        game: 'Free Fire',
        map: 'Bermuda',
        mode: 'Solo',
        entryFee: 30,
        prizePool: 1200,
        maxSlots: 48,
        startTime: new Date(now + 5 * 60 * 60 * 1000).toISOString(),
        status: 'upcoming',
        roomId: 'TBA',
        roomPass: 'TBA',
        createdAt: new Date(now).toISOString()
      }
    ],
    registrations: [
      {
        id: 'r1',
        playerName: 'Aarav Sharma',
        teamName: 'Team Hydra',
        game: 'BGMI',
        inGameId: '5129485712',
        phone: '9876543210',
        upiId: 'aarav@upi',
        matchId: 'm1',
        matchTitle: 'Appex BGMI Erangel Classic #12',
        status: 'verified',
        createdAt: new Date(now - 3600 * 1000).toISOString()
      }
    ],
    results: [
      {
        id: 'res1',
        matchId: 'm0',
        matchTitle: 'Appex BGMI Miramar Showdown #11',
        game: 'BGMI',
        completedAt: new Date(now - 24 * 3600 * 1000).toISOString(),
        rankings: [
          { rank: 1, playerName: 'RohitOP', teamName: 'SoulX', kills: 11, prize: 1200 },
          { rank: 2, playerName: 'ViperFF', teamName: 'GodLike', kills: 8, prize: 700 },
          { rank: 3, playerName: 'Shadow99', teamName: 'ApexSquad', kills: 6, prize: 400 }
        ]
      }
    ]
  };
}

function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = getInitialData();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// Get full platform state (auto-polled by frontend & dashboard)
app.get('/api/state', (req, res) => {
  const db = readDb();
  res.json(db);
});

// Register / Join a match
app.post('/api/registrations', (req, res) => {
  const { playerName, teamName, game, inGameId, phone, upiId, matchId } = req.body;
  if (!playerName || !game || !inGameId || !phone || !matchId) {
    return res.status(400).json({ error: 'Missing required registration fields.' });
  }
  const db = readDb();
  const match = db.matches.find((m) => m.id === matchId);
  if (!match) {
    return res.status(404).json({ error: 'Selected match not found.' });
  }

  const newReg = {
    id: 'r' + Date.now(),
    playerName,
    teamName: teamName || 'Solo',
    game,
    inGameId,
    phone,
    upiId: upiId || '',
    matchId,
    matchTitle: match.title,
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  db.registrations.unshift(newReg);
  writeDb(db);
  res.status(201).json(newReg);
});

// Owner: update registration status
app.patch('/api/registrations/:id', (req, res) => {
  const { status } = req.body;
  const db = readDb();
  const reg = db.registrations.find((r) => r.id === req.params.id);
  if (!reg) return res.status(404).json({ error: 'Registration not found.' });
  if (status) reg.status = status;
  writeDb(db);
  res.json(reg);
});

// Owner: delete registration
app.delete('/api/registrations/:id', (req, res) => {
  const db = readDb();
  db.registrations = db.registrations.filter((r) => r.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Owner: create upcoming match
app.post('/api/matches', (req, res) => {
  const { title, game, map, mode, entryFee, prizePool, maxSlots, startTime, roomId, roomPass, imageUrl } = req.body;
  if (!title || !game || !startTime) {
    return res.status(400).json({ error: 'Title, game, and startTime are required.' });
  }
  const db = readDb();
  const newMatch = {
    id: 'm' + Date.now(),
    title,
    game,
    map: map || 'Erangel',
    mode: mode || 'Squad',
    entryFee: Number(entryFee) || 0,
    prizePool: Number(prizePool) || 0,
    maxSlots: Number(maxSlots) || 100,
    startTime: new Date(startTime).toISOString(),
    status: 'upcoming',
    roomId: roomId || 'TBA',
    roomPass: roomPass || 'TBA',
    imageUrl: imageUrl || '',
    createdAt: new Date().toISOString()
  };
  db.matches.push(newMatch);
  writeDb(db);
  res.status(201).json(newMatch);
});

// Owner: update match (timing, room ID/pass, status)
app.patch('/api/matches/:id', (req, res) => {
  const db = readDb();
  const match = db.matches.find((m) => m.id === req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  const updatable = ['title', 'game', 'map', 'mode', 'entryFee', 'prizePool', 'maxSlots', 'startTime', 'status', 'roomId', 'roomPass'];
  updatable.forEach((key) => {
    if (req.body[key] !== undefined) {
      match[key] = key === 'startTime' ? new Date(req.body[key]).toISOString() : req.body[key];
    }
  });
  writeDb(db);
  res.json(match);
});

// Owner: delete match
app.delete('/api/matches/:id', (req, res) => {
  const db = readDb();
  db.matches = db.matches.filter((m) => m.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Owner: publish match result (auto-marks match as completed)
app.post('/api/results', (req, res) => {
  const { matchId, matchTitle, game, rankings, resultImage } = req.body;
  if (!matchTitle || !game || (!Array.isArray(rankings) && !resultImage)) {
    return res.status(400).json({ error: 'matchTitle, game, and either rankings or resultImage are required.' });
  }
  const db = readDb();
  const newResult = {
    id: 'res' + Date.now(),
    matchId: matchId || '',
    matchTitle,
    game,
    resultImage: resultImage || '',
    completedAt: new Date().toISOString(),
    rankings: (rankings || []).map((r, idx) => ({
      rank: Number(r.rank) || idx + 1,
      playerName: r.playerName,
      teamName: r.teamName || 'Solo',
      kills: Number(r.kills) || 0,
      prize: Number(r.prize) || 0
    }))
  };

  if (matchId) {
    const match = db.matches.find((m) => m.id === matchId);
    if (match) match.status = 'completed';
  }

  db.results.unshift(newResult);
  writeDb(db);
  res.status(201).json(newResult);
});

// Owner: delete result
app.delete('/api/results/:id', (req, res) => {
  const db = readDb();
  db.results = db.results.filter((r) => r.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Appex Esport backend running on http://localhost:${PORT}`);
});

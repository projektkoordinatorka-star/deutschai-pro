// DeutschAI Pro — Backend API Server
// Node.js + Express
// Skrýva Claude API kľúč pred používateľmi
// Nasadiť na: Vercel, Railway, Render, Fly.io

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*'
}));

// Serve static files (the HTML app)
app.use(express.static(path.join(__dirname, 'public')));

// ─── Simple in-memory user store (replace with DB in production) ──────────────
// V produkcii: použiť PostgreSQL (Supabase), MongoDB Atlas alebo PlanetScale
const users = new Map();
const sessions = new Map();
const usage = new Map(); // userId -> { date, count }

// Demo user
users.set('demo@deutschai.pro', {
  id: 'demo',
  email: 'demo@deutschai.pro',
  name: 'Demo User',
  school: 'Demo School',
  plan: 'free',
  passwordHash: 'demo1234' // V produkcii: bcrypt hash
});

// ─── AUTH ROUTES ──────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.get(email);
  if (!user || user.passwordHash !== password) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  sessions.set(token, user.id);
  res.json({
    token,
    user: { email: user.email, name: user.name, school: user.school, plan: user.plan }
  });
});

app.post('/api/auth/register', (req, res) => {
  const { email, name, password, school } = req.body;
  if (!email || !name || !password || password.length < 8) {
    return res.status(400).json({ error: 'Invalid data' });
  }
  if (users.has(email)) {
    return res.status(409).json({ error: 'Email already registered' });
  }
  const id = 'u_' + Date.now().toString(36);
  users.set(email, { id, email, name, school: school || '', plan: 'free', passwordHash: password });
  res.json({ success: true });
});

// ─── MIDDLEWARE: Auth check ───────────────────────────────────────────────────
function requireAuth(req, res, next) {
  const token = req.headers['authorization']?.replace('Bearer ', '');
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  const userId = sessions.get(token);
  for (const [, user] of users) {
    if (user.id === userId) { req.user = user; break; }
  }
  if (!req.user) return res.status(401).json({ error: 'User not found' });
  next();
}

// ─── USAGE CHECK ─────────────────────────────────────────────────────────────
function checkUsage(req, res, next) {
  const today = new Date().toDateString();
  const key = req.user.id;
  const u = usage.get(key) || { date: '', count: 0 };

  if (u.date !== today) {
    usage.set(key, { date: today, count: 0 });
    u.count = 0;
  }

  const limit = req.user.plan === 'pro' ? Infinity : 20;
  if (u.count >= limit) {
    return res.status(429).json({
      error: 'Daily limit reached',
      limit,
      count: u.count
    });
  }
  req.usageData = u;
  next();
}

// ─── MAIN GENERATE ROUTE ──────────────────────────────────────────────────────
// API kľúč je bezpečne uložený v environment variable — používateľ ho nikdy nevidí
app.post('/api/generate', requireAuth, checkUsage, async (req, res) => {
  const { prompt, lang = 'de' } = req.body;

  if (!prompt || prompt.length < 10) {
    return res.status(400).json({ error: 'Invalid prompt' });
  }

  const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
  if (!CLAUDE_API_KEY) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  const systemPrompt = lang === 'de'
    ? `Du bist ein erfahrener Assistent für Deutschlehrer an Schulen in der Slowakei, Tschechien, Polen, Österreich und Deutschland.
Du antwortest auf Deutsch, Beispiele und Übungen sind auf Deutsch.
Du hältst immer das GER-Niveau ein. Deine Ausgaben sind direkt im Unterricht verwendbar.
Formatiere übersichtlich. Verwende pädagogische Fachbegriffe.`
    : `You are an expert assistant for German language teachers in schools across Slovakia, Czech Republic, Poland, Austria and Germany.
You respond in English, but all examples and exercises are in German.
Always respect the CEFR level. Outputs must be directly usable in the classroom.
Format clearly using standard pedagogical terminology.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 2000,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    // Increment usage
    const u = usage.get(req.user.id) || { date: new Date().toDateString(), count: 0 };
    u.count++;
    usage.set(req.user.id, u);

    res.json({
      text: data.content?.[0]?.text || '',
      usage: { count: u.count, limit: req.user.plan === 'pro' ? null : 20 }
    });

  } catch (err) {
    console.error('Claude API error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── USAGE INFO ───────────────────────────────────────────────────────────────
app.get('/api/usage', requireAuth, (req, res) => {
  const today = new Date().toDateString();
  const u = usage.get(req.user.id) || { date: today, count: 0 };
  res.json({
    count: u.date === today ? u.count : 0,
    limit: req.user.plan === 'pro' ? null : 20,
    plan: req.user.plan
  });
});

// ─── UPGRADE (Stripe webhook placeholder) ────────────────────────────────────
// V produkcii: integrovať Stripe Checkout + webhook
app.post('/api/upgrade', requireAuth, (req, res) => {
  // TODO: Stripe Checkout Session
  // const session = await stripe.checkout.sessions.create({ ... })
  // return res.json({ url: session.url })
  res.json({ message: 'Stripe integration placeholder — coming soon' });
});

// ─── Serve index.html for all routes (SPA) ────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`DeutschAI Pro server running on port ${PORT}`);
  console.log(`API key configured: ${process.env.CLAUDE_API_KEY ? 'YES ✓' : 'NO ✗'}`);
});

# DeutschAI Pro — Inštalačná príručka
## Návod na spustenie a nasadenie aplikácie

---

## Čo ste dostali

```
nemcina-app/
├── public/
│   └── index.html      ← Celá frontendová aplikácia (DE/EN)
├── server.js           ← Backend server (skrýva API kľúč)
├── package.json        ← Node.js závislosti
├── vercel.json         ← Konfigurácia pre Vercel hosting
└── SETUP.md            ← Tento návod
```

---

## Krok 1 — Získajte Claude API kľúč

1. Idite na **console.anthropic.com**
2. Vytvorte účet / prihláste sa
3. Kliknite **API Keys → Create Key**
4. Skopírujte kľúč (začína `sk-ant-api03-...`)
5. **Tento kľúč nikomu nedávajte** — bude skrytý na serveri

**Odhadovaná mesačná cena API:**
- 50 učiteľov × 50 generovaní = cca 15–20 USD/mesiac
- 200 učiteľov × 50 generovaní = cca 50–80 USD/mesiac

---

## Krok 2 — Nasadiť na Vercel (zadarmo, 5 minút)

### 2a. Vytvorte GitHub repozitár
1. Idite na **github.com** → New repository → `deutschai-pro`
2. Nahrajte všetky súbory z priečinka `nemcina-app/`

### 2b. Nasadiť na Vercel
1. Idite na **vercel.com** → Sign up (zadarmo)
2. **New Project** → Import váš GitHub repozitár
3. Framework: **Other** (nie Next.js)
4. Root Directory: `.` (koreň)
5. Kliknite **Deploy**

### 2c. Nastaviť API kľúč (DÔLEŽITÉ!)
V Vercel dashboarde:
1. **Settings → Environment Variables**
2. Pridajte:
   - Name: `CLAUDE_API_KEY`
   - Value: `sk-ant-api03-váš-kľúč-tu`
3. **Save** → **Redeploy**

Vaša appka beží na: `https://deutschai-pro.vercel.app`

---

## Krok 3 — Upraviť frontend pre backend

V súbore `public/index.html` nájdite riadok:
```javascript
const apiKey = '%%API_KEY%%';
```

Zmeňte volanie API z priameho Anthropic volania na váš backend:

```javascript
// NAMIESTO TOHTO (priame volanie — odhaľuje kľúč):
const res = await fetch('https://api.anthropic.com/v1/messages', {...})

// POUŽITE TOTO (cez váš backend — kľúč je skrytý):
const res = await fetch('/api/generate', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + userToken
  },
  body: JSON.stringify({ prompt, lang })
});
const data = await res.json();
const text = data.text;
```

---

## Krok 4 — Predaj a platby (Stripe)

### Nastaviť Stripe
1. **stripe.com** → Vytvorte účet
2. **Products** → Create product: "DeutschAI Pro" — 7€/mesiac
3. Skopírujte **Price ID**: `price_1ABC...`
4. Nastavte webhook pre `customer.subscription.created`

### Pridať Stripe do servera
```bash
npm install stripe
```

```javascript
// server.js — doplniť:
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

app.post('/api/upgrade', requireAuth, async (req, res) => {
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: 'price_1ABC...', quantity: 1 }],
    success_url: 'https://váša-url.vercel.app/?upgraded=1',
    cancel_url: 'https://váša-url.vercel.app/',
    customer_email: req.user.email,
  });
  res.json({ url: session.url });
});
```

---

## Krok 5 — Vlastná doména (voliteľné)

1. Kúpte doménu napr. **deutschai.pro** na Namecheap (~12€/rok)
2. V Vercel: **Settings → Domains** → Add domain
3. Nastavte DNS záznamy podľa inštrukcií Vercelu

---

## Databáza pre produkciu

Aktuálny server používa pamäť (reštartom sa stratia používatelia).
Pre produkciu odporúčam **Supabase** (PostgreSQL zadarmo):

1. **supabase.com** → New project
2. Vytvorte tabuľky:
```sql
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  school TEXT,
  plan TEXT DEFAULT 'free',
  password_hash TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE usage (
  user_id UUID REFERENCES users(id),
  date DATE,
  count INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, date)
);
```
3. Nahraďte `users Map` volaním Supabase klienta

---

## Biznis model — príklady

| Predplatitelia | Príjem (7€) | API náklady | Zisk |
|---|---|---|---|
| 20 učiteľov | 140 €/mes | ~8 € | **132 €** |
| 50 učiteľov | 350 €/mes | ~20 € | **330 €** |
| 100 učiteľov | 700 €/mes | ~40 € | **660 €** |
| 200 učiteľov | 1400 €/mes | ~80 € | **1320 €** |

---

## Kde predávať

- **Facebook skupiny** učiteľov nemčiny (SK, CZ, PL)
- **Goethe Institut** komunity
- **DAJF** (Asociácia učiteľov nemčiny)
- **Product Hunt** (pre medzinárodný trh)
- Vlastný newsletter

---

## Podpora / Kontakt

Ak potrebujete pomoc s nasadením, databázou alebo Stripe integráciou,
všetko je pripravené na rozšírenie — stačí sa opýtať.

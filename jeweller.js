/* =========================================================
   jeweller.html page logic — renders a single jeweller's profile.
   Reads ?id=N from the URL, looks up J (from data.js), and
   renders rates, reviews, and a price-alert form.
   ========================================================= */

const API_BASE = window.API_BASE || 'http://127.0.0.1:4000';
function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

function trackEvent(event) {
  const id = getJewellerId();
  if (!id) return;
  fetch(`${API_BASE}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jeweller_id: id, event }),
  }).catch(() => {});
}

function fmt(n)   { return '₹' + Math.round(n).toLocaleString('en-IN'); }
function dispRate(n) { return (n == null || isNaN(n)) ? '—' : fmt(n); }
function hasRate(j)  { return j && j.r22g != null && !isNaN(j.r22g); }
function stars(n) {
  return Array.from({ length: 5 }).map((_, i) =>
    `<span style="color:${i < Math.round(n) ? 'var(--acc)' : '#2a3a50'};font-size:14px">★</span>`
  ).join('');
}
function shareJewellerWA(id) {
  const j = J.find(x => x.id === id); if (!j) return;
  const url  = j.slug ? `${window.location.origin}/shop/${j.slug}` : `${window.location.origin}/jeweller.html?id=${j.id}`;
  const text = hasRate(j)
    ? `💰 *${j.name}* (${j.area}) — today's gold rate:\n\n` +
      `• 22K: ₹${j.r22g.toLocaleString('en-IN')}/g  (₹${(j.r22g*10).toLocaleString('en-IN')}/10g)\n` +
      `• 24K: ₹${j.r24g.toLocaleString('en-IN')}/g\n` +
      (j.making != null ? `• Making: ${j.making}%\n` : '') +
      `\nView live rates: ${url}`
    : `*${j.name}* (${j.area}) — daily rate not yet integrated. Compare verified Ahmedabad jewellers: ${url}`;
  trackEvent('share');
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}
window.shareJewellerWA = shareJewellerWA;

function hoursHtml(hours) {
  if (!hours || !hours.length) return '<div class="jp-empty">Hours not listed.</div>';
  const todayIdx = new Date().getDay();           // Sun=0..Sat=6
  const order    = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayKey = order[todayIdx];
  return `<div class="jp-hours-grid">${hours.map(h => {
    const isToday = h.day === todayKey;
    const time    = h.open === 'Closed' ? 'Closed' : `${h.open} – ${h.close}`;
    return `<div class="day ${isToday ? 'today' : ''}">${h.day}${isToday ? ' · today' : ''}</div><div class="time ${isToday ? 'today' : ''}">${time}</div>`;
  }).join('')}</div>`;
}

function trustOf(j) {
  const approved = (j.reviews || []).filter(r => r.status === 'approved');
  if (!approved.length) return null;
  return {
    avg: Math.round((approved.reduce((s, r) => s + r.stars, 0) / approved.length) * 10) / 10,
    n:   approved.length,
  };
}

function getJewellerId() {
  const params = new URLSearchParams(window.location.search);
  const id     = parseInt(params.get('id'), 10);
  if (Number.isFinite(id)) return id;
  if (window.__JEWELLER_ID__) return window.__JEWELLER_ID__;
  return null;
}

async function syncFromDB() {
  try {
    const res = await fetch(`${API_BASE}/api/jewellers`);
    if (!res.ok) return;
    const rows = await res.json();
    rows.forEach(row => {
      const j = J.find(x => x.id === row.id);
      if (!j) return;
      // Direct assignment so NULL from backend clears stale local data.
      j.r22g         = row.r22g;
      j.r24g         = row.r24g;
      j.making       = row.making;
      j.updated      = row.updated;
      // Credibility fields populated via dashboard (Phase 1.1 onboarding).
      j.phone        = row.phone;
      j.whatsapp     = row.whatsapp;
      j.address_line = row.address_line;
      j.photo_url    = row.photo_url;
      j.gst_number   = row.gst_number;
      j.bis_license  = row.bis_license;
      j.verified     = row.verified;
      j.slug         = row.slug;
      j.photos       = (row.photos || []).map(p => p.photo_url);
    });
  } catch (_) { /* fall back to J */ }
}

function render() {
  const root = document.getElementById('jpContent');
  const id   = getJewellerId();
  const j    = J.find(x => x.id === id);

  if (!j) {
    root.innerHTML = `<p>Jeweller not found. <a href="index.html" style="color:var(--acc)">Back to rates</a>.</p>`;
    document.title = 'Not found — Ahmedabad Gold';
    return;
  }

  document.title = `${j.name} — Today's Gold Rate | Ahmedabad Gold`;
  document.getElementById('crumbName').textContent = j.name;

  const trust = trustOf(j);
  const hasR  = hasRate(j);
  const r22t  = hasR ? j.r22g * 10 : null;
  const r24t  = hasR ? j.r24g * 10 : null;
  const addressLine = j.address_line || j.area || '';
  const makingStr = (j.making != null && !isNaN(j.making)) ? `${j.making}%` : '—';

  const credBadges = [];
  if (j.bis_license)  credBadges.push(`<span class="cred-badge cred-gold">BIS Hallmark</span>`);
  if (j.gst_number)   credBadges.push(`<span class="cred-badge">GST ${esc(j.gst_number)}</span>`);
  if (j.whatsapp)     credBadges.push(`<a class="cred-badge cred-wa" href="https://wa.me/${j.whatsapp.replace(/[^0-9]/g,'')}" target="_blank" rel="noopener">WhatsApp</a>`);
  if (j.phone)        credBadges.push(`<a class="cred-badge" href="tel:${j.phone}">Call ${j.phone}</a>`);
  const credRow = credBadges.length ? `<div class="cred-row">${credBadges.join('')}</div>` : '';

  const approvedReviews = (j.reviews || []).filter(r => r.status === 'approved');
  const reviewsHtml = approvedReviews.length
    ? approvedReviews.map(r => `
        <div class="jp-review">
          <div class="jp-review-head">
            <span class="jp-review-name">${esc(r.name)}${r.verified ? '<span class="jp-verified-tag">Verified</span>' : ''}</span>
            <span class="jp-review-date">${r.date}</span>
          </div>
          <div style="margin-bottom:6px">${stars(r.stars)}</div>
          <div class="jp-review-text">${esc(r.text)}</div>
        </div>`).join('')
    : '<div class="jp-empty">No reviews yet.</div>';

  const photoGallery = (j.photos || []).length
    ? `<div class="jp-photos">${j.photos.map(src => `<div class="jp-photo"><img src="${src}" alt="${j.name}" loading="lazy" /></div>`).join('')}</div>`
    : '';

  const hasAddress = j.address || j.mapQuery;

  // 3D Gold bar SVG with detailed faces, bevels, engravings
  const goldBarSvg = `<svg viewBox="0 0 280 160" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gFront" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0%" stop-color="#f0d060"/><stop offset="20%" stop-color="#e0be40"/>
        <stop offset="45%" stop-color="#d4a836"/><stop offset="70%" stop-color="#c89830"/>
        <stop offset="100%" stop-color="#a07c3b"/>
      </linearGradient>
      <linearGradient id="gTop" x1="0" y1="1" x2=".5" y2="0">
        <stop offset="0%" stop-color="#e8c547"/><stop offset="40%" stop-color="#f5e07a"/>
        <stop offset="100%" stop-color="#ffe89a"/>
      </linearGradient>
      <linearGradient id="gRight" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c89830"/><stop offset="100%" stop-color="#8a6b28"/>
      </linearGradient>
      <linearGradient id="gLeft" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#b8922e"/><stop offset="100%" stop-color="#906e22"/>
      </linearGradient>
      <linearGradient id="gBevel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(255,255,255,.2)"/><stop offset="100%" stop-color="rgba(0,0,0,.1)"/>
      </linearGradient>
      <linearGradient id="gShine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="rgba(255,255,255,0)"/><stop offset="40%" stop-color="rgba(255,255,255,.18)"/>
        <stop offset="60%" stop-color="rgba(255,255,255,.05)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>
      </linearGradient>
      <filter id="gShadow"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".35"/></filter>
      <filter id="gInner"><feGaussianBlur in="SourceAlpha" stdDeviation="1" result="b"/>
        <feOffset dy="1" result="o"/><feComposite in="SourceGraphic" in2="o" operator="over"/>
      </filter>
    </defs>
    <g filter="url(#gShadow)">
      <!-- Bottom edge (ground shadow face) -->
      <polygon points="28,60 248,60 258,130 18,130" fill="#7a5e1e" opacity=".3"/>
      <!-- Left side face -->
      <polygon points="18,130 28,60 48,32 38,98" fill="url(#gLeft)"/>
      <!-- Front face -->
      <polygon points="38,98 28,60 248,60 258,130 18,130" fill="url(#gFront)"/>
      <!-- Top face -->
      <polygon points="48,32 228,32 248,60 28,60" fill="url(#gTop)"/>
      <!-- Right side face -->
      <polygon points="228,32 248,60 258,130 238,98" fill="url(#gRight)"/>
      <!-- Top bevel highlight -->
      <polygon points="48,32 228,32 238,42 38,42" fill="url(#gBevel)" opacity=".5"/>
      <!-- Front bevel line -->
      <line x1="32" y1="62" x2="252" y2="62" stroke="rgba(255,255,255,.12)" stroke-width=".5"/>
      <!-- Inner bevel rectangle on front face -->
      <rect x="55" y="72" width="168" height="42" rx="1" fill="none" stroke="#8a6b28" stroke-width=".8" opacity=".5"/>
      <!-- Engraved content -->
      <text x="139" y="90" text-anchor="middle" font-family="DM Sans,sans-serif" font-size="14" font-weight="700" fill="#7a5e1e" letter-spacing="4" opacity=".7">999.9</text>
      <text x="139" y="106" text-anchor="middle" font-family="DM Sans,sans-serif" font-size="8" font-weight="500" fill="#7a5e1e" letter-spacing="3" opacity=".6">FINE GOLD</text>
      <!-- Weight stamp (left) -->
      <text x="45" y="125" font-family="DM Mono,monospace" font-size="7" fill="#7a5e1e" opacity=".45" letter-spacing="1">1 KG</text>
      <!-- Shine sweep overlay -->
      <polygon points="48,32 140,32 165,60 55,60" fill="url(#gShine)"/>
      <polygon points="38,60 130,60 145,98 28,98" fill="rgba(255,255,255,.04)"/>
    </g>
  </svg>`;

  let secNum = 0;
  root.innerHTML = `
    <!-- Velvet banner with gold bar -->
    <div class="jp-velvet-banner">
      <div class="jp-velvet-content">
        <div>
          <div class="eyebrow">${addressLine ? esc(addressLine).toUpperCase() : 'AHMEDABAD JEWELLER'}</div>
          <h1 class="jp-name">${esc(j.name)}</h1>
          ${trust ? `<div style="margin-top:14px">${stars(trust.avg)} <span style="color:#f0ebde;font-weight:600;font-size:14px">${trust.avg}</span> <span style="color:rgba(240,235,222,.5);font-size:12px">(${trust.n} review${trust.n === 1 ? '' : 's'})</span></div>` : ''}
          <div class="jp-area">${j.about || ''}</div>
          ${credRow}
          ${j.rate_url ? `<div style="margin-top:16px;font-size:12px;color:rgba(240,235,222,.45)">Verified — rate at <a href="${j.rate_url}" target="_blank" rel="noopener" style="color:#c2984f;text-decoration:none;border-bottom:1px solid rgba(194,152,79,.4)">${new URL(j.rate_url).hostname}</a></div>` : ''}
          <div style="margin-top:20px;display:flex;gap:8px;flex-wrap:wrap">
            <button onclick="shareJewellerWA(${j.id})" class="cred-badge cred-wa" style="cursor:pointer;font-size:12px;padding:8px 16px;border:0">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="vertical-align:-2px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              Share rate
            </button>
            ${j.active ? '<span class="jp-verified">Active Partner</span>' : ''}
          </div>
        </div>
        <div class="jp-gold-bar-wrap">
          <div class="jp-bar-glow"></div>
          ${goldBarSvg}
          <div class="jp-bar-glint"></div>
          <div class="jp-bar-reflect"></div>
        </div>
      </div>
    </div>

    <!-- Price card with karat selector -->
    <div class="jp-price-card">
      ${hasR ? `
        <div class="jp-karat-bar" id="jpKaratBar">
          <button class="jp-karat-btn" data-k="24">24K</button>
          <button class="jp-karat-btn" data-k="22">22K</button>
          <button class="jp-karat-btn" data-k="18">18K</button>
          <button class="jp-karat-btn" data-k="14">14K</button>
        </div>
        <div id="jpRateDisplay"></div>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--acc-border);display:flex;justify-content:space-between;align-items:center" class="jp-price-grid">
          <div>
            <div class="lbl">MAKING</div>
            <div class="val" style="font-size:18px;margin-top:2px">${makingStr}</div>
          </div>
          <div style="text-align:right">
            <div class="lbl">UPDATED</div>
            <div class="val" style="font-size:15px;margin-top:2px">${j.updated || '—'}</div>
          </div>
        </div>
      ` : `
        <div class="jp-price-eyebrow">TODAY'S RATE</div>
        <div style="color:var(--muted);font-size:14px;line-height:1.7;padding:12px 0">
          Today's rate not yet published.${j.rate_url ? ` <a href="${j.rate_url}" target="_blank" style="color:var(--acc);text-decoration:none">Check official page</a>.` : ' Check back later.'}
        </div>
      `}
    </div>

    <!-- Price trend -->
    <div class="jp-section jp-reveal" style="padding-top:48px">
      <div class="jp-section-hd">
        <div class="num">0${++secNum}</div>
        <h2>Price trend</h2>
        <p>Daily 22K rate vs IBJA market reference.</p>
      </div>
      <div>
        <div class="jp-range-bar" id="jpRangeBar">
          <button class="jp-range-btn" data-range="1w">1W</button>
          <button class="jp-range-btn active" data-range="1m">1M</button>
          <button class="jp-range-btn" data-range="3m">3M</button>
          <button class="jp-range-btn" data-range="1y">1Y</button>
          <button class="jp-range-btn" data-range="all">All</button>
          <span class="jp-range-legend">
            <span class="jp-dot" style="background:#D4AF37"></span> ${j.name}
            <span class="jp-dot" style="background:#6c7a8c;margin-left:.7rem"></span> IBJA
          </span>
        </div>
        <div id="priceChart" style="width:100%;height:280px"></div>
        <div id="chartEmpty" style="display:none;color:var(--muted);font-size:13px;font-style:italic;text-align:center;padding:2rem">Chart will populate as rates are published.</div>
      </div>
    </div>

    ${photoGallery ? `
    <div class="jp-section jp-reveal">
      <div class="jp-section-hd">
        <div class="num">0${++secNum}</div>
        <h2>The shop</h2>
      </div>
      <div>${photoGallery}</div>
    </div>` : ''}

    ${(j.hours && j.hours.length) || hasAddress ? `
    <div class="jp-section jp-reveal">
      <div class="jp-section-hd">
        <div class="num">0${++secNum}</div>
        <h2>Visit</h2>
        <p>Hours and directions.</p>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2.5rem;align-items:start">
        <div>
          <div style="font-size:10.5px;letter-spacing:.22em;color:var(--acc);font-weight:500;text-transform:uppercase;margin-bottom:14px">Working hours</div>
          ${hoursHtml(j.hours)}
        </div>
        ${hasAddress ? `
        <div>
          <div style="font-size:10.5px;letter-spacing:.22em;color:var(--acc);font-weight:500;text-transform:uppercase;margin-bottom:14px">Location</div>
          ${j.address ? `<p style="color:var(--muted);font-size:13.5px;margin:0 0 12px;line-height:1.6">${j.address}</p>` : ''}
          <iframe class="jp-map" style="height:240px" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
            src="https://www.google.com/maps?q=${encodeURIComponent(j.mapQuery || j.name + ' ' + (j.area || 'Ahmedabad'))}&output=embed"></iframe>
          <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.mapQuery || j.name + ' ' + (j.area || 'Ahmedabad'))}" target="_blank" style="display:inline-block;margin-top:10px;color:var(--acc);text-decoration:none;font-size:12.5px;letter-spacing:.04em">Open in Maps →</a>
        </div>` : ''}
      </div>
    </div>` : ''}

    <div class="jp-section jp-reveal">
      <div class="jp-section-hd">
        <div class="num">0${++secNum}</div>
        <h2>Reviews</h2>
        ${trust ? `<p>${trust.avg} average from ${trust.n} verified review${trust.n === 1 ? '' : 's'}.</p>` : '<p>Be the first to leave a review.</p>'}
      </div>
      <div>${reviewsHtml}</div>
    </div>

    <div class="jp-section jp-reveal">
      <div class="jp-section-hd">
        <div class="num">0${++secNum}</div>
        <h2>Price alert</h2>
        <p>Get notified when gold drops to your target.</p>
      </div>
      <div>
        <div class="jp-alert-form">
          <select id="jpPurity">
            <option value="22k">22K</option>
            <option value="24k">24K</option>
          </select>
          <input id="jpPrice" type="number" placeholder="Target per gram" min="5000" max="15000" />
          <input id="jpEmail" type="email" placeholder="Your email" />
          <button id="jpSubmit">Notify me →</button>
        </div>
        <div id="jpMsg" class="jp-msg"></div>
      </div>
    </div>
  `;

  document.getElementById('jpSubmit').addEventListener('click', () => submitAlert(j));

  // Karat selector
  if (hasR) {
    const karatData = {
      '24': { purity: '99.9%', perG: j.r24g, per10: j.r24g * 10 },
      '22': { purity: '91.6%', perG: j.r22g, per10: j.r22g * 10 },
      '18': { purity: '75.0%', perG: Math.round(j.r24g * 18 / 24), per10: Math.round(j.r24g * 18 / 24) * 10 },
      '14': { purity: '58.5%', perG: Math.round(j.r24g * 14 / 24), per10: Math.round(j.r24g * 14 / 24) * 10 },
    };
    function switchKarat(k) {
      document.querySelectorAll('.jp-karat-btn').forEach(b => b.classList.toggle('active', b.dataset.k === k));
      const d = karatData[k];
      const el = document.getElementById('jpRateDisplay');
      el.innerHTML = `
        <div class="jp-rate-reveal">
          <div class="jp-price-eyebrow" style="margin-top:4px">${k} KARAT GOLD · ${d.purity} PURE</div>
          <div class="jp-price-24">${fmt(d.perG)}<span style="font-size:16px;color:var(--muted);font-weight:400;margin-left:6px">per gram</span></div>
          <div style="margin-top:12px;display:flex;gap:2rem">
            <div><div class="lbl">PER 10 GRAMS</div><div class="val" style="margin-top:4px">${fmt(d.per10)}</div></div>
            <div><div class="lbl">PER 100 GRAMS</div><div class="val" style="margin-top:4px">${fmt(d.perG * 100)}</div></div>
          </div>
        </div>
      `;
    }
    switchKarat('24');
    document.getElementById('jpKaratBar').addEventListener('click', e => {
      const btn = e.target.closest('.jp-karat-btn');
      if (btn) switchKarat(btn.dataset.k);
    });
  }

  // Scroll-reveal observer
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('jp-visible'); revealObs.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.jp-reveal').forEach(el => revealObs.observe(el));

  renderPriceChart(j.id);
}

/* ─── Trend chart — TradingView Lightweight Charts ────────
   Same UX as the dashboard chart so buyers and jewellers see
   the same visualisation. Gold line = this shop's 22K, dashed
   grey = IBJA market reference. Range selector reloads both.
─────────────────────────────────────────────────────────── */
let jpTvChart = null, jpSeriesYou = null, jpSeriesMcx = null;
let jpCurrentRange = '1m';
let jpJewellerId = null;

function jpInitChart() {
  if (jpTvChart) return;
  const el = document.getElementById('priceChart');
  jpTvChart = LightweightCharts.createChart(el, {
    width: el.clientWidth,
    height: 280,
    layout: { background: { color: 'transparent' }, textColor: '#a0a8b8', fontSize: 11 },
    grid:   { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
    timeScale:       { borderColor: 'rgba(255,255,255,0.08)', timeVisible: false, secondsVisible: false },
    crosshair: { mode: 1 },
    localization: { priceFormatter: (v) => '₹' + Math.round(v).toLocaleString('en-IN') },
  });
  jpSeriesMcx = jpTvChart.addLineSeries({
    color: '#6c7a8c', lineWidth: 1, lineStyle: 2,
    priceLineVisible: false, lastValueVisible: false, title: 'IBJA 22K',
  });
  jpSeriesYou = jpTvChart.addLineSeries({
    color: '#D4AF37', lineWidth: 2,
    priceLineVisible: true, lastValueVisible: true, title: 'Shop 22K',
  });
  new ResizeObserver(() => jpTvChart.applyOptions({ width: el.clientWidth })).observe(el);

  document.getElementById('jpRangeBar').addEventListener('click', (e) => {
    const btn = e.target.closest('.jp-range-btn');
    if (!btn) return;
    document.querySelectorAll('.jp-range-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    jpCurrentRange = btn.dataset.range;
    renderPriceChart(jpJewellerId);
  });
}

function jpPointsToLine(points, valueKey, isoKey = 'day') {
  return points
    .filter(p => p[valueKey] != null)
    .map(p => {
      const t = p[isoKey] || (p.recorded_at ? p.recorded_at.slice(0, 10) : null);
      return t ? { time: t, value: p[valueKey] } : null;
    })
    .filter(Boolean);
}

async function renderPriceChart(jewellerId) {
  jpJewellerId = jewellerId;
  jpInitChart();
  const empty = document.getElementById('chartEmpty');
  const wrap  = document.getElementById('priceChart');
  try {
    const [yoursRes, mcxRes] = await Promise.all([
      fetch(`${API_BASE}/api/jewellers/${jewellerId}/history?range=${jpCurrentRange}`),
      fetch(`${API_BASE}/api/mcx-history?range=${jpCurrentRange}&metal=gold`),
    ]);
    const yours = await yoursRes.json();
    const mcx   = await mcxRes.json();

    const yourPoints = jpPointsToLine(yours.points || [], 'close22');
    const mcxPoints  = jpPointsToLine(mcx.points   || [], 'r22g');

    if (!yourPoints.length && !mcxPoints.length) {
      wrap.style.display  = 'none';
      empty.style.display = 'block';
      return;
    }
    wrap.style.display  = 'block';
    empty.style.display = 'none';

    jpSeriesYou.setData(yourPoints);
    jpSeriesMcx.setData(mcxPoints);
    jpTvChart.timeScale().fitContent();
  } catch (err) {
    console.warn('Chart load failed:', err.message);
  }
}

async function submitAlert(j) {
  const purity = document.getElementById('jpPurity').value;
  const price  = parseFloat(document.getElementById('jpPrice').value);
  const email  = document.getElementById('jpEmail').value.trim();
  const msg    = document.getElementById('jpMsg');

  msg.className = 'jp-msg';
  if (!email || !email.includes('@')) { msg.className = 'jp-msg err'; msg.textContent = 'Please enter a valid email.'; return; }
  if (!price || price < 5000 || price > 15000) { msg.className = 'jp-msg err'; msg.textContent = 'Target price must be between ₹5,000 and ₹15,000 per gram.'; return; }

  msg.className = 'jp-msg'; msg.textContent = '';
  try {
    const res = await fetch(`${API_BASE}/api/alerts/subscribe`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, jeweller_id: j.id, purity, threshold_price: price }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to set alert');
    trackEvent('alert');
    msg.className   = 'jp-msg ok';
    msg.textContent = data.message || 'Alert saved! Check your email for confirmation.';
    document.getElementById('jpPrice').value = '';
  } catch (err) {
    msg.className   = 'jp-msg err';
    msg.textContent = err.message;
  }
}

syncFromDB().then(() => { render(); trackEvent('view'); });

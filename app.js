/* App principal com autenticação local, registro de boas e "ações a melhorar", gráficos e ranking */

const USERS_KEY = "ecotrack-users";
const CURRENT_KEY = "ecotrack-current";

const actionData = {
  "bike-commute": { label: "Deslocamento de bicicleta", icon: "🚲", carbon: 4, waste: 1, energy: 2, score: 18 },
  "reusable-bottle": { label: "Garrafa reutilizável", icon: "💧", carbon: 3, waste: 2, energy: 1, score: 14 },
  "public-transit": { label: "Transporte público", icon: "🚌", carbon: 3, waste: 1, energy: 2, score: 15 },
  "plant-based-meal": { label: "Refeição à base de plantas", icon: "🥗", carbon: 5, waste: 2, energy: 4, score: 20 },
  recycling: { label: "Reciclagem", icon: "♻️", carbon: 1, waste: 5, energy: 1, score: 12 },
  "energy-saving": { label: "Hábito de economia de energia", icon: "💡", carbon: 2, waste: 0, energy: 6, score: 16 },
  composting: { label: "Compostagem", icon: "🌱", carbon: 2, waste: 5, energy: 1, score: 17 }
};

const badActionData = {
  "car-drive": { label: "Dirigir carro", icon: "🚗", unit: "km", factor: 0.18, defaultQty: 20 },
  flight: { label: "Voo", icon: "✈️", unit: "km", factor: 0.12, defaultQty: 500 },
  "meat-meal": { label: "Refeição com carne", icon: "🍖", unit: "refeições", factor: 2.7, defaultQty: 1 },
  "single-use": { label: "Produto descartável", icon: "🧴", unit: "itens", factor: 0.08, defaultQty: 3 },
  "high-energy": { label: "Uso intenso de energia", icon: "⚡", unit: "kWh", factor: 0.45, defaultQty: 10 }
};

const starterGood = [
  { id: crypto.randomUUID(), date: getTodayISO(-3), action: "bike-commute", impact: 7, notes: "Deixou o carro de lado e foi de bicicleta pela manhã." },
  { id: crypto.randomUUID(), date: getTodayISO(-4), action: "recycling", impact: 5, notes: "Separou plástico e papel para coleta." },
  { id: crypto.randomUUID(), date: getTodayISO(-5), action: "plant-based-meal", impact: 8, notes: "Preparou um almoço com lentilhas e verduras." },
  { id: crypto.randomUUID(), date: getTodayISO(-6), action: "reusable-bottle", impact: 6, notes: "Encheu uma garrafa reutilizável na torneira." }
];

// Helpers de armazenamento
function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function setCurrentUsername(username) {
  localStorage.setItem(CURRENT_KEY, username);
}
function getCurrentUsername() {
  return localStorage.getItem(CURRENT_KEY);
}

// Hash de senha (SHA-256) com fallback
async function hashPassword(password) {
  try {
    const enc = new TextEncoder().encode(password);
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return btoa(password);
  }
}

async function createUser(username, password) {
  const users = loadUsers();
  if (users.find(u => u.username === username)) throw new Error('Usuário já existe');
  const hash = await hashPassword(password);
  const user = { username, passwordHash: hash, createdAt: new Date().toISOString(), entriesGood: [], entriesBad: [] };
  users.push(user);
  saveUsers(users);
  return user;
}

async function loginUser(username, password) {
  const users = loadUsers();
  const user = users.find(u => u.username === username);
  if (!user) throw new Error('Usuário não encontrado');
  const hash = await hashPassword(password);
  if (user.passwordHash !== hash) throw new Error('Senha incorreta');
  setCurrentUsername(username);
  return user;
}

function logout() {
  localStorage.removeItem(CURRENT_KEY);
  location.reload();
}

function saveCurrentUser(user) {
  const users = loadUsers();
  const idx = users.findIndex(u => u.username === user.username);
  if (idx >= 0) users[idx] = user; else users.push(user);
  saveUsers(users);
}

function getCurrentUser() {
  const username = getCurrentUsername();
  if (!username) return null;
  const users = loadUsers();
  return users.find(u => u.username === username) || null;
}

// UTIL
function getTodayISO(daysFromNow = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split('T')[0];
}

// UI elementos
const loginForm = document.getElementById('login-form');
const createForm = document.getElementById('create-form');
const showCreateBtn = document.getElementById('show-create');
const showLoginBtn = document.getElementById('show-login');
const authScreen = document.getElementById('auth-screen');
const appContainer = document.getElementById('app-container');
const logoutBtn = document.getElementById('logout-button');
const currentUserSpan = document.getElementById('current-user');
const resetButton = document.getElementById('reset-data');

// Good actions
const form = document.getElementById('activity-form');
const dateInput = document.getElementById('entry-date');
const impactRange = document.getElementById('impact-level');
const impactValue = document.getElementById('impact-value');
const entriesList = document.getElementById('entries-list');

// Bad actions
const badForm = document.getElementById('bad-action-form');
const badDate = document.getElementById('bad-date');
const badType = document.getElementById('bad-action-type');
const badQuantity = document.getElementById('bad-quantity');
const badQuantityUnit = document.getElementById('bad-quantity-unit');
const badCo2 = document.getElementById('bad-co2');
const badNotes = document.getElementById('bad-notes');
const badEntriesList = document.getElementById('bad-entries-list');

function formatCarbonKg(value) {
  const num = Number(value) || 0;
  return `${num % 1 === 0 ? num.toFixed(0) : num.toFixed(1)} kg`;
}

function getBadEmissionInfo(type) {
  return badActionData[type] || badActionData['car-drive'];
}

function getEstimatedBadCo2(type, quantity) {
  const info = getBadEmissionInfo(type);
  const amount = Number(quantity) || 0;
  return amount * (Number(info.factor) || 0);
}

function updateBadQuantityUi() {
  const type = badType.value;
  const info = getBadEmissionInfo(type);
  if (badQuantityUnit) badQuantityUnit.textContent = info.unit || '';
  if (badQuantity) {
    badQuantity.min = '0';
    badQuantity.step = '0.1';
    badQuantity.value = badQuantity.value && Number(badQuantity.value) > 0 ? badQuantity.value : (info.defaultQty ?? 1);
    badQuantity.placeholder = `Ex: ${info.defaultQty ?? 1}`;
  }
  updateBadCo2Estimate();
}

function updateBadCo2Estimate() {
  const type = badType.value;
  const estimated = getEstimatedBadCo2(type, badQuantity ? badQuantity.value : 0);
  if (badCo2) badCo2.textContent = formatCarbonKg(estimated);
}

// Other UI
const scoreTotalEl = document.getElementById('score-total');
const entryCountEl = document.getElementById('entry-count');
const carbonSavedEl = document.getElementById('carbon-saved');
const co2EmittedEl = document.getElementById('co2-emitted');
const ecoStreakEl = document.getElementById('eco-streak');
const articlesEl = document.getElementById('articles');
const leaderList = document.getElementById('leader-list');
const canvas = document.getElementById('emission-chart');

// Inicialização
function showTab(id){
  // esconder todas as seções
  document.querySelectorAll('#tabs > section').forEach(s=>s.style.display='none');
  // remover classe ativa dos botões
  document.querySelectorAll('.tab-button').forEach(b=>b.classList.remove('active'));
  // mostrar a seção solicitada
  const el = document.getElementById(id);
  if(el) el.style.display='block';
  // marcar botão ativo
  const activeBtn = document.querySelector(`.tab-button[data-tab="${id}"]`);
  if(activeBtn) activeBtn.classList.add('active');
}

document.querySelectorAll('.tab-button').forEach(btn=>{
  btn.addEventListener('click',()=>{
    showTab(btn.dataset.tab);
    if(btn.dataset.tab==='evolution') renderChart();
    if(btn.dataset.tab==='leaderboard') renderLeaderboard();
  });
});

showCreateBtn.addEventListener('click',()=>{ createForm.style.display='block'; loginForm.style.display='none'; });
showLoginBtn.addEventListener('click',()=>{ createForm.style.display='none'; loginForm.style.display='block'; });
logoutBtn.addEventListener('click', logout);

loginForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  try{
    await loginUser(username,password);
    openAppForUser();
  }catch(err){ alert(err.message); }
});

createForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const username = document.getElementById('create-username').value.trim();
  const password = document.getElementById('create-password').value;
  try{
    await createUser(username,password);
    await loginUser(username,password);
    openAppForUser();
  }catch(err){ alert(err.message); }
});

function openAppForUser(){
  const user = getCurrentUser();
  if(!user) return;
  authScreen.style.display='none';
  appContainer.style.display='block';
  logoutBtn.style.display='inline-block';
  currentUserSpan.textContent = user.username;
  // initialize values
  dateInput.value = getTodayISO();
  badDate.value = getTodayISO();
  impactRange.value = 6; updateImpactOutput();
  if (badQuantity) badQuantity.value = getBadEmissionInfo(badType.value).defaultQty ?? 1;
  updateBadQuantityUi();
  renderDashboard();
  renderEntriesList();
  renderBadEntries();
  renderArticles();
  // mostrar aba padrão e atualizar visual
  showTab('dashboard');
}

// Good entries helpers
function normalizeEntry(entry){
  const action = actionData[entry.action] ?? actionData['bike-commute'];
  const impact = Math.max(1, Number(entry.impact) || 1);
  const baseScore = Math.round(action.score * (impact/10));
  return { id: entry.id||crypto.randomUUID(), date: entry.date||getTodayISO(), action: entry.action, impact, notes: entry.notes||'', score: baseScore };
}

function getGoodEntries(){
  const user = getCurrentUser();
  if(!user) return [];
  return (user.entriesGood||[]).map(normalizeEntry);
}

function saveGoodEntry(entry){
  const user = getCurrentUser();
  if(!user) return;
  user.entriesGood = [entry, ...(user.entriesGood||[])];
  saveCurrentUser(user);
}

// Bad entries helpers
function normalizeBad(entry){
  return { id: entry.id||crypto.randomUUID(), date: entry.date||getTodayISO(), type: entry.type, co2: Number(entry.co2)||0, notes: entry.notes||'' };
}
function getBadEntries(){
  const user = getCurrentUser(); if(!user) return [];
  return (user.entriesBad||[]).map(normalizeBad);
}
function saveBadEntry(entry){
  const user = getCurrentUser(); if(!user) return;
  user.entriesBad = [entry, ...(user.entriesBad||[])];
  saveCurrentUser(user);
}

function updateImpactOutput(){ if(impactValue) impactValue.textContent = `${impactRange.value} / 10`; }

function calculateStats(){
  const goods = getGoodEntries();
  const bads = getBadEntries();
  const goodScore = goods.reduce((s,e)=>s+e.score,0);
  const co2Emitted = bads.reduce((s,b)=>s + (Number(b.co2)||0),0);
  const carbonSaved = goods.reduce((s,e)=>s + ((actionData[e.action]?.carbon||0) * (e.impact/8)),0);
  const entryCount = goods.length + bads.length;
  const ecoStreak = Math.max(0, Math.min(goods.length,7));
  const netScore = Math.max(0, Math.round(Math.min(100, goodScore - Math.round(co2Emitted))));
  return { netScore, co2Emitted: Math.round(co2Emitted), carbonSaved: Math.round(carbonSaved), entryCount, ecoStreak };
}

function renderDashboard(){
  const stats = calculateStats();
  if(scoreTotalEl) scoreTotalEl.textContent = stats.netScore;
  if(entryCountEl) entryCountEl.textContent = stats.entryCount;
  if(carbonSavedEl) carbonSavedEl.textContent = `${stats.carbonSaved} kg`;
  if(co2EmittedEl) co2EmittedEl.textContent = `${stats.co2Emitted} kg`;
  if(ecoStreakEl) ecoStreakEl.textContent = `${stats.ecoStreak} dias`;
}

function renderEntriesList(){
  const list = getGoodEntries();
  if(!entriesList) return;
  if(!list.length){ entriesList.innerHTML = '<li class="empty-state">Nenhuma ação registrada ainda. Comece adicionando seu primeiro hábito ecológico.</li>'; return; }
  entriesList.innerHTML = list.slice(0,6).map(e=>{
    const a = actionData[e.action]||actionData['bike-commute'];
    return `<li class="entry-item"><div class="entry-icon">${a.icon}</div><div class="entry-copy"><strong>${a.label}</strong><p>${new Date(e.date).toLocaleDateString()}${e.notes? ' · ' + e.notes: ''}</p></div><div class="entry-score">+${e.score}</div></li>`;
  }).join('');
}

function renderBadEntries(){
  const list = getBadEntries();
  if(!badEntriesList) return;
  if(!list.length){ badEntriesList.innerHTML = '<li class="empty-state">Nenhum registro de emissões ainda.</li>'; return; }
  badEntriesList.innerHTML = list.slice(0,6).map(b=>{
    const d = badActionData[b.type]||{icon:'⚠️',label:b.type};
    return `<li class="entry-item"><div class="entry-icon">${d.icon}</div><div class="entry-copy"><strong>${d.label}</strong><p>${new Date(b.date).toLocaleDateString()} · ${b.co2} kg${b.notes? ' · ' + b.notes: ''}</p></div><div class="entry-score" style="color:#c04">-${Math.round(b.co2)}</div></li>`;
  }).join('');
}

// Events
form.addEventListener('submit', (e)=>{
  e.preventDefault();
  const entry = normalizeEntry({ id: crypto.randomUUID(), date: dateInput.value||getTodayISO(), action: document.getElementById('action-type').value, impact: Number(impactRange.value), notes: document.getElementById('notes').value.trim() });
  saveGoodEntry(entry);
  dateInput.value = getTodayISO(); impactRange.value=6; updateImpactOutput(); renderEntriesList(); renderDashboard();
});

badForm.addEventListener('submit',(e)=>{
  e.preventDefault();
  const type = badType.value;
  const quantity = Number(badQuantity ? badQuantity.value : 0) || 0;
  const co2 = getEstimatedBadCo2(type, quantity);
  const entry = normalizeBad({ id: crypto.randomUUID(), date: badDate.value||getTodayISO(), type, co2, notes: badNotes.value.trim() });
  saveBadEntry(entry);
  badDate.value = getTodayISO(); badQuantity.value = getBadEmissionInfo(type).defaultQty ?? 1; badNotes.value=''; updateBadCo2Estimate(); renderBadEntries(); renderDashboard();
});

badType.addEventListener('change', updateBadQuantityUi);
badQuantity.addEventListener('input', updateBadCo2Estimate);

resetButton.addEventListener('click', ()=>{
  const user = getCurrentUser();
  if(!user) return; if(!confirm('Redefinir registros do usuário atual? Isso não apagará contas de outros usuários.')) return;
  user.entriesGood = [];
  user.entriesBad = [];
  saveCurrentUser(user);
  renderEntriesList(); renderBadEntries(); renderDashboard();
});

impactRange.addEventListener('input', updateImpactOutput);

// Artigos estáticos (exemplos)
const sampleArticles = [
  { title: 'Como pequenas mudanças reduzem suas emissões', source: 'Eco News', url:'#', summary: 'Dicas práticas para reduzir CO₂ no dia a dia.' },
  { title: 'O impacto dos voos na pegada de carbono', source: 'Green Journal', url:'#', summary: 'Análise de como viagens aéreas contribuem para emissões.' },
  { title: 'Alimentação e meio ambiente', source: 'Sustentável Hoje', url:'#', summary: 'Escolhas alimentares que ajudam a reduzir a pegada.' }
];

function renderArticles(){
  if(!articlesEl) return;
  articlesEl.innerHTML = sampleArticles.map(a=>`<article style="margin-bottom:12px"><h4>${a.title}</h4><p class="subtext">${a.source} · ${a.summary}</p><a href="${a.url}" target="_blank">Ler mais</a></article>`).join('');
}

// Chart (simples)
function renderChart(){
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  // tentar usar cache pré-calculado para renderizar rapidamente
  let data = [];
  try{
    const cached = sessionStorage.getItem('ecotrack-chart-cache');
    if(cached){ data = JSON.parse(cached); }
  }catch(e){ data = []; }
  // se não há cache, calcular a partir dos registros
  if(!data || !data.length){
    const bads = getBadEntries();
    const days = 14; data = [];
    for(let i=days-1;i>=0;i--){ const date = getTodayISO(-i); const sum = bads.filter(b=>b.date===date).reduce((s,b)=>s+Number(b.co2||0),0); data.push({date, value: sum}); }
  }
  // Limpar canvas
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // desenhar eixo com grid sutil
  const padding=40; const w=canvas.width; const h=canvas.height;
  const max = Math.max(1, ...data.map(d=>d.value));
  ctx.strokeStyle='#edf6f0'; ctx.lineWidth=1;
  // eixo Y grid
  const gridLines = 4;
  for(let i=0;i<=gridLines;i++){
    const y = padding + (i/(gridLines))*(h-2*padding);
    ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(w-padding, y); ctx.stroke();
  }
  // eixo
  ctx.strokeStyle='#e6efe9'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(padding, padding); ctx.lineTo(padding, h-padding); ctx.lineTo(w-padding, h-padding); ctx.stroke();
  // linha de dados
  ctx.strokeStyle='#2f9e69'; ctx.lineWidth=2; ctx.beginPath();
  data.forEach((d,i)=>{
    const x = padding + (i/(data.length-1))*(w-2*padding);
    const y = h-padding - (d.value/max)*(h-2*padding);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
  // pontos
  ctx.fillStyle='#1f6b47'; data.forEach((d,i)=>{
    const x = padding + (i/(data.length-1))*(w-2*padding);
    const y = h-padding - (d.value/max)*(h-2*padding);
    ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2); ctx.fill();
  });
  // labels de datas (compactas)
  ctx.fillStyle = 'rgba(23,48,36,0.6)'; ctx.font = '11px Inter, sans-serif';
  data.forEach((d,i)=>{
    const x = padding + (i/(data.length-1))*(w-2*padding);
    ctx.fillText(d.date.slice(5), x-14, h-10);
  });
}

// Leaderboard
function renderLeaderboard(){
  const users = loadUsers();
  const rows = users.map(u=>{
    const totalCO2 = (u.entriesBad||[]).reduce((s,b)=>s + Number(b.co2||0),0);
    const totalMarks = ((u.entriesGood||[]).length + (u.entriesBad||[]).length);
    const rankScore = totalCO2 * 1.5 + totalMarks * 0.5; // menor é melhor
    const points = Math.max(0, Math.round(10000 - rankScore*10));
    return { username: u.username, totalCO2: Math.round(totalCO2), totalMarks, rankScore, points };
  });
  rows.sort((a,b)=> a.totalCO2 - b.totalCO2 || b.points - a.points);
  leaderList.innerHTML = rows.map((r,i)=>`<li style="margin-bottom:8px"><strong>#${i+1} ${r.username}</strong> · ${r.totalCO2} kg CO₂ · Pontos: ${r.points}</li>`).join('');
}

// Inicializar se já estiver logado
if(getCurrentUsername()){
  openAppForUser();
} else {
  // mostrar auth
  authScreen.style.display='block';
}
  
renderArticles();
  
// Background tasks: manter leaderboard e dados do gráfico atualizados periodicamente
setInterval(()=>{
  try{
    renderLeaderboard();
    // pre-render chart data para acesso rápido
    const bads = getBadEntries();
    const days = 14; const agg = [];
    for(let i=days-1;i>=0;i--){ const date = getTodayISO(-i); const sum = bads.filter(b=>b.date===date).reduce((s,b)=>s+Number(b.co2||0),0); agg.push({date,value:sum}); }
    sessionStorage.setItem('ecotrack-chart-cache', JSON.stringify(agg));
  }catch(e){ /* silencioso */ }
}, 60_000);
  
// Atualizar leaderboard agora
renderLeaderboard();

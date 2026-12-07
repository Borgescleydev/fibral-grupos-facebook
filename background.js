/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Executor (campanhas + extração) e agenda. Uma tarefa por vez, numa aba dedicada do Facebook.
importScripts("util.js", "seed.js", "update.js");
const S = chrome.storage.local;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => (a + Math.random() * (b - a)) * 1000;
const FB = "https://www.facebook.com/";
// filtro nativo da busca do Facebook "Grupos públicos" (parâmetro filters em base64)
const FB_PUBLIC = btoa(JSON.stringify({ "public_groups:0": JSON.stringify({ name: "public_groups", args: "" }) }));
const ACESSO = { publico: "só livres", privado: "só restritos" };
const ROTULO = { post: "Postagem", engage: "Engajamento", join: "Entrada", invite: "Convite", check: "Verificação" };
let cur = null;           // tarefa em execução: {stop, tabId, run, job}
const queue = [];

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
chrome.alarms.create("tick", { periodInMinutes: 1 });
chrome.alarms.create("atualizacao", { periodInMinutes: 360 }); // procura versão nova no GitHub a cada 6 h
const checkUpdate = () => UPD.check().catch(() => {}); // sem internet: tenta de novo no próximo ciclo (não é erro a registrar)
chrome.runtime.onStartup.addListener(checkUpdate);
S.remove("run"); // execução que sobrou de um worker encerrado está morta

// primeira instalação: grava os modelos prontos e os dados da empresa (61labs.com.br)
chrome.runtime.onInstalled.addListener(async () => {
  const d = await S.get(["templates", "settings", "seedV"]);
  const up = {};
  if (!d.templates) up.templates = SEED.templates;
  if (!d.settings?.empresa) up.settings = { ...d.settings, empresa: { ...U.EMPRESA } };
  if (!d.seedV) up.seedV = SEED.versao;
  if (Object.keys(up).length) await S.set(up);
  console.info(`${U.SIGN.produto} — desenvolvido por ${U.SIGN.por}`);
  checkUpdate();
});

// ---- armazenamento
const get = async k => (await S.get(k))[k];
const settings = async () => U.cfg((await get("settings")) || {});
async function log(level, msg, camp = "") {
  const l = (await get("log")) || [];
  l.unshift({ ts: Date.now(), level, camp, msg });
  await S.set({ log: l.slice(0, 1000) });
}
// registro de erros (storage.errors): o que falhou, onde e com que contexto, para diagnóstico e correção numa próxima versão.
// Só o background grava (o painel manda por mensagem), assim não há duas escritas concorrentes na mesma chave.
async function logErr(where, msg, ctx = {}, stack = "") {
  try {
    const l = (await get("errors")) || [];
    l.unshift({ ts: Date.now(), where, msg: String(msg).slice(0, 500), stack: String(stack || "").slice(0, 2000), ctx, v: chrome.runtime.getManifest().version });
    await S.set({ errors: l.slice(0, 300) });
  } catch {}
}
self.addEventListener("error", e => logErr("executor", e.message || "erro não tratado", { arquivo: e.filename, linha: e.lineno }, e.error?.stack));
self.addEventListener("unhandledrejection", e => logErr("executor", e.reason?.message || String(e.reason), {}, e.reason?.stack));
async function counter() {
  const c = await get("counter");
  return c?.day === U.ymd() ? c : { day: U.ymd() };
}
async function bump(type, n = 1) {
  const c = await counter();
  c[type] = (c[type] || 0) + n;
  await S.set({ counter: c });
}
async function patch(key, id, fn) {
  const list = (await get(key)) || [];
  const item = list.find(x => x.id === id);
  if (item) { fn(item); await S.set({ [key]: list }); }
}
const setRun = p => { Object.assign(cur.run, p); return S.set({ run: cur.run }); };

// imagem do modelo: arte do pacote (midia/…) vira data URL, que é o que a página do Facebook consegue ler
async function imageData(src) {
  if (!src || src.startsWith("data:")) return src || null;
  try {
    const res = await fetch(chrome.runtime.getURL(src));
    if (!res.ok) throw 0;
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return `data:${res.headers.get("content-type") || "image/jpeg"};base64,${btoa(bin)}`;
  } catch { return null; }
}

// ---- aba + navegação
async function getTab(show) {
  const id = await get("runTab");
  let tab = id && await chrome.tabs.get(id).catch(() => null);
  if (!tab) tab = await chrome.tabs.create({ url: FB, active: !!show });
  else if (show) await chrome.tabs.update(tab.id, { active: true });
  await S.set({ runTab: tab.id });
  return tab.id;
}
// espera que sobrevive ao limite de 30s do service worker e respeita o Parar
async function wait(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end && !cur?.stop) {
    await sleep(Math.min(5000, end - Date.now()));
    chrome.runtime.getPlatformInfo();
  }
}
async function goto(tabId, url) {
  const done = new Promise(res => {
    const h = (id, i) => id === tabId && i.status === "complete" && (chrome.tabs.onUpdated.removeListener(h), res());
    chrome.tabs.onUpdated.addListener(h);
    setTimeout(() => { chrome.tabs.onUpdated.removeListener(h); res(); }, 30000);
  });
  await chrome.tabs.update(tabId, { url });
  await done;
  await wait(3500);
}
// fala com a página; se o content script não existir (aba anterior a uma recarga da extensão) recarrega uma vez
async function ask(tabId, msg, url) {
  for (let t = 0; t < 2; t++) {
    try { return await chrome.tabs.sendMessage(tabId, msg); }
    catch { if (t === 0 && url) await goto(tabId, url); }
  }
  return { err: "a página do Facebook não respondeu (recarregue a aba)", code: "noReply" };
}

// ---- tarefas
async function runCampaign(job) {
  const c = job.c || ((await get("campaigns")) || []).find(x => x.id === job.id);
  if (!c) return log("err", "Campanha não encontrada");
  const groups = (await get("groups")) || [], tpls = (await get("templates")) || [];
  let items = c.groupIds.map(id => groups.find(g => g.id === id)).filter(Boolean);
  const tp = c.templateIds.map(id => tpls.find(t => t.id === id)).filter(Boolean);
  const cfg = await settings(), check = c.type === "check";
  const limit = check ? Infinity : cfg.limits[c.type];
  const min = check ? 4 : c.min ?? cfg.min, max = check ? 9 : c.max ?? cfg.max;
  if (c.type === "join") { // nada a fazer nos grupos em que já entramos / pedimos
    const todo = items.filter(g => g.status !== "membro" && g.status !== "pendente");
    if (todo.length < items.length) await log("info", `${items.length - todo.length} grupo(s) já participado(s)/pendente(s) ignorado(s)`, c.name);
    items = todo;
  }
  if (!items.length && c.type === "engage") items.push(null); // engajar sem grupos = feed inicial
  if (!items.length) return log("warn", "Campanha sem grupos", c.name);
  if (c.type === "post" && !tp.length) return log("warn", "Campanha de postagem sem modelos", c.name);

  // rodízio: se a execução anterior parou no limite diário, esta continua do grupo seguinte
  const start = !job.c && c.cursor > 0 && c.cursor < items.length ? c.cursor : 0;
  if (start) items = [...items.slice(start), ...items.slice(0, start)];

  const tabId = cur.tabId = await getTab(!job.scheduled);
  cur.run = { id: c.id, label: c.name, type: c.type, total: items.length, done: 0, ok: 0, fail: 0, current: "", startedAt: Date.now() };
  await S.set({ run: cur.run });
  await log("info", `Iniciada${job.scheduled ? " (agendada)" : ""}: ${items.length} destino(s)${start ? `, continuando do ${start + 1}º grupo` : ""}`, c.name);

  let ok = 0, fail = 0, streak = 0, done = 0, status = "concluída";
  for (let i = 0; i < items.length; i++) {
    const g = items[i];
    if (cur.stop) { status = "parada"; break; }
    const used = (await counter())[c.type] || 0;
    if (used >= limit) { status = "limite diário"; await log("warn", `Limite diário de ${ROTULO[c.type].toLowerCase()} atingido (${limit}). O restante fica para a próxima execução.`, c.name); break; }
    await setRun({ current: g ? g.name : "Feed inicial", done: i, ok, fail });
    const url = g ? g.url : FB;
    await goto(tabId, url);
    if (cur.stop) { status = "parada"; break; }

    let r;
    if (c.type === "post") {
      const t = c.mode === "rand" ? U.pick(tp) : tp[(start + i) % tp.length];
      const vars = U.vars(cfg.empresa, { link: t.link, grupo: g.name, campanha: c.name });
      r = await ask(tabId, { cmd: "post", text: U.spin(t.text, vars), image: await imageData(t.image) }, url);
    } else if (c.type === "engage") {
      const variants = tp.length ? Array.from({ length: 12 }, () => { const t = U.pick(tp); return U.spin(t.text, U.vars(cfg.empresa, { link: t.link, grupo: g?.name || "", campanha: c.name })); }) : [];
      r = await ask(tabId, { cmd: "engage", comments: variants, doLike: c.doLike, doComment: c.doComment && variants.length > 0,
        count: Math.min(c.perGroup || 5, limit - used), min, max }, url);
    } else if (c.type === "join") r = await ask(tabId, { cmd: "join" }, url);
    else if (check) r = await ask(tabId, { cmd: "check" }, url);
    else r = await ask(tabId, { cmd: "invite", n: c.n || 10 }, url);

    done = i + 1;
    const name = g?.name || "feed";
    if (g && r?.privacy) await patch("groups", g.id, x => { x.privacy = r.privacy; });
    if (r?.ok) {
      ok++; streak = 0;
      if (!check) await bump(c.type, r.done || 1);
      if (g) await patch("groups", g.id, x => {
        if (c.type === "post") { x.posts = (x.posts || 0) + 1; x.lastPostAt = Date.now(); x.status = "membro"; }
        if (c.type === "join") x.status = x.privacy === "privado" ? "pendente" : "membro"; // grupo privado só recebe o pedido
        if (check && r.member) x.status = "membro";
      });
      const acc = { publico: "livre", privado: "restrito" }[r.privacy] || "não identificado";
      await log("ok", check ? `${name}: acesso ${acc}${r.member ? " (já é membro)" : ""}`
        : c.type === "join" ? `${name}: ${r.privacy === "privado" ? "pedido enviado (aguardando aprovação)" : "entrou"}`
        : `${ROTULO[c.type]} em ${name}${r.done ? ` (${r.done} posts)` : ""}`, c.name);
    } else {
      fail++; streak++;
      if (g && r?.code === "approval") await patch("groups", g.id, x => { x.status = "pendente"; });
      if (g && r?.code === "notMember") await patch("groups", g.id, x => { if (x.status === "membro") x.status = "novo"; });
      await log("err", `${ROTULO[c.type]} em ${name}: ${r?.err || "sem resposta"}`, c.name);
      // "não participa" e "pede aprovação" são situação do grupo, não defeito: ficam só no histórico
      if (!["notMember", "approval"].includes(r?.code)) await logErr("facebook", `${ROTULO[c.type]}: ${r?.err || "sem resposta"}`, { acao: c.type, campanha: c.name, grupo: g?.name || "feed", url, codigo: r?.code || "", pagina: r?.diag || null }, r?.stack);
      if (streak >= cfg.maxFails) { status = `interrompida (${streak} falhas seguidas)`; break; }
    }
    await setRun({ done, ok, fail });
    if (i < items.length - 1) await wait(rand(min, max));
  }
  const cursor = status === "limite diário" || status === "parada" ? (start + done) % items.length : 0;
  await patch("campaigns", c.id, x => { x.lastRun = { at: Date.now(), ok, fail, status }; x.cursor = cursor; });
  await log("info", `Fim: ${status} — ${ok} ok, ${fail} falha(s)`, c.name);
}

async function runExtract(job) {
  const priv = job.source === "joined" ? "" : job.priv || "";
  const label = { search: `busca "${job.query}"`, joined: "meus grupos", page: "página atual" }[job.source] + (priv ? `, ${ACESSO[priv]}` : "");
  cur.run = { label: `Lendo: ${label}`, type: "extract", total: 1, done: 0, current: "", startedAt: Date.now() };
  await S.set({ run: cur.run });
  const tabId = cur.tabId = job.source === "page" ? job.tabId : await getTab(true);
  let url = null;
  if (job.source === "search") url = `${FB}search/groups/?q=${encodeURIComponent(job.query)}${priv === "publico" ? `&filters=${encodeURIComponent(FB_PUBLIC)}` : ""}`;
  if (job.source === "joined") url = `${FB}groups/joins/`;
  if (url) await goto(tabId, url);
  const r = await ask(tabId, { cmd: "extract", priv }, url);
  if (r?.found) {
    await S.set({ extracted: r.found, extractedSrc: job.source, extractedQuery: job.query || "", extractedPriv: priv });
    await log(r.found.length ? "ok" : "warn", `Leitura (${label}): ${r.found.length} grupo(s)${priv ? ` de ${r.scanned ?? "?"} lido(s)` : ""}`);
  } else { await log("err", `Leitura (${label}) falhou: ${r?.err || "sem resposta"}`); await logErr("facebook", `Leitura de grupos: ${r?.err || "sem resposta"}`, { acao: "extract", origem: job.source, busca: job.query || "", filtro: priv, url, pagina: r?.diag || null }, r?.stack); }
}

async function next() {
  if (cur) return;
  const job = queue.shift();
  if (!job) return;
  cur = { stop: false, job, run: {} };
  try { await (job.kind === "campaign" ? runCampaign : runExtract)(job); }
  catch (e) { await log("err", `Erro inesperado: ${e.message}`); await logErr("executor", e.message, { tarefa: job.kind, id: job.id || job.source || "" }, e.stack); }
  cur = null;
  await S.remove("run");
  next();
}
const enqueue = job => {
  if (job.kind === "campaign" && (cur?.job.id === job.id || queue.some(q => q.id === job.id))) return false;
  queue.push(job); next(); return true;
};

// ---- agenda: dispara um horário se agora está até 30 min depois dele e ele ainda não rodou
async function tick() {
  const now = new Date();
  for (const c of (await get("campaigns")) || []) {
    const s = c.schedule;
    if (!s?.enabled || !s.days?.includes(now.getDay())) continue;
    for (const t of s.times || []) {
      const [h, m] = t.split(":").map(Number);
      const diff = (now - new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m)) / 60000;
      const slot = `${U.ymd(now)} ${t}`;
      if (diff >= 0 && diff < 30 && c.lastSlot !== slot) {
        await patch("campaigns", c.id, x => { x.lastSlot = slot; });
        enqueue({ kind: "campaign", id: c.id, scheduled: true });
        break;
      }
    }
  }
}
chrome.alarms.onAlarm.addListener(a => a.name === "tick" ? tick() : a.name === "atualizacao" && checkUpdate());

chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.cmd === "run") reply({ queued: enqueue({ kind: "campaign", id: m.id }) });
  else if (m.cmd === "adhoc") { // execução avulsa, não salva: entrar / verificar acesso dos grupos escolhidos
    const name = m.type === "join" ? "Entrar em grupos" : "Verificar acesso";
    reply({ queued: enqueue({ kind: "campaign", id: "adhoc", c: { id: "adhoc", name, type: m.type, groupIds: m.ids, templateIds: [], min: null, max: null } }) });
  }
  else if (m.cmd === "extract") { enqueue({ kind: "extract", source: m.source, query: m.query, priv: m.priv, tabId: m.tabId }); reply({}); }
  else if (m.cmd === "logErr") logErr(m.where, m.msg, m.ctx, m.stack).then(() => reply({}));
  else if (m.cmd === "checkUpdate") UPD.check().then(u => reply({ update: u }), e => reply({ err: e.message }));
  else if (m.cmd === "stop") {
    queue.length = 0;
    if (cur) { cur.stop = true; cur.tabId && chrome.tabs.sendMessage(cur.tabId, { cmd: "abort" }).catch(() => {}); }
    reply({});
  }
  return true;
});

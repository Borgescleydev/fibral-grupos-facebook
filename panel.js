/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Painel lateral. Vanilla: um render() a partir do estado; inputs ligam em V por data-b; cliques passam por data-a.
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = chrome.storage.local;
const ico = (n, c = "") => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
console.info(`%c${U.SIGN.produto}%c desenvolvido por ${U.SIGN.por}`, "font-weight:700;color:#6FA0F0", "color:inherit");

const TYPES = {
  post: { label: "Postar", hint: "Publica um modelo (texto + imagem) em cada grupo escolhido." },
  engage: { label: "Engajar", hint: "Curte e comenta as publicações mais recentes de cada grupo." },
  join: { label: "Entrar", hint: "Pede para participar de cada grupo. Grupos com perguntas são pulados." },
  invite: { label: "Convidar", hint: "Convida seus amigos para cada grupo." },
};
const TABS = [["home", "Início", "home"], ["camp", "Campanhas", "camp"], ["groups", "Grupos", "groups"], ["tpl", "Modelos", "tpl"], ["set", "Ajustes", "set"]];
const STEPS = ["Conteúdo", "Grupos", "Horário"];
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const STATUS = { novo: "Novo", membro: "Membro", pendente: "Pendente" };
const PRESETS = [["Dias úteis · 9h", [1, 2, 3, 4, 5], ["09:00"]], ["Seg, qua e sex · 8h e 18h", [1, 3, 5], ["08:00", "18:00"]], ["Todo dia · 12h", [0, 1, 2, 3, 4, 5, 6], ["12:00"]]];
const VARS = [["telefone", "Telefone"], ["whatsapp", "Link do WhatsApp"], ["link", "Link do modelo"], ["site", "Site"], ["cidade", "Cidade"], ["empresa", "Empresa"], ["grupo", "Nome do grupo"]];

const st = { groups: [], templates: [], campaigns: [], log: [], counter: {}, settings: {}, run: null, extracted: [], extractedSrc: "", extractedQuery: "", extractedPriv: "", update: null, updateChecked: 0, updatedTo: null, errors: [], errorsSeen: 0 };
const V = { tab: "home", gtab: "list", q: "", tag: "", stat: "", priv: "", orig: "", xpriv: "", sel: [], gedit: null, add: "", bulkTag: "", bulkStat: "", more: 200,
  ext: { src: "joined", query: "", priv: "" }, xsel: [], camp: null, step: 1, cq: "", ctag: "", err: "", adv: false, newTime: "09:00",
  tplKind: "post", tpl: null, prev: "", pick: false, hl: "", hq: "", resetAsk: false, eopen: null, upd: null, pasta: "" }; // upd: {busy, msg, err} do botão Atualizar; pasta: nome da pasta conectada

const cfg = () => U.cfg(st.settings);
const used = t => st.counter?.day === U.ymd() ? st.counter[t] || 0 : 0;
const save = o => S.set(o);
const byId = (list, id) => list.find(x => x.id === id);
const fmtDT = d => new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
const fmtT = ts => new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const ago = ts => { const m = (Date.now() - ts) / 60000; return m < 1 ? "agora" : m < 60 ? `há ${m | 0} min` : m < 1440 ? `há ${m / 60 | 0} h` : `há ${m / 1440 | 0} d`; };
const dur = s => s < 90 ? "cerca de 1 min" : s < 3600 ? `cerca de ${Math.round(s / 60)} min` : `cerca de ${(s / 3600).toFixed(1).replace(".", ",")} h`;
const n1 = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const setPath = (path, v) => { const k = path.split("."); const last = k.pop(); k.reduce((o, p) => o[p], V)[last] = v; };
const getPath = path => path.split(".").reduce((o, p) => o?.[p], V);
const bind = (path, extra = "") => `id="b-${path.replace(/\./g, "-")}" data-b="${path}" ${extra}`;
const val = path => esc(getPath(path) ?? "");
const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
// texto de vitrine: primeira opção de cada variação e variáveis já trocadas
const plain = t => String(t.text || "").replace(/\{([^{}|]*)(?:\|[^{}]*)+\}/g, "$1").replace(/\{(\w+)\}/g, (m, k) => U.vars(cfg().empresa, { link: t.link })[k] ?? m);
const tplLink = t => t.link === "custom" ? (t.custom || "").trim() || "/" : t.link;
const preview = t => U.spin(t.text || "", U.vars(cfg().empresa, { link: tplLink(t), grupo: "Nome do Grupo", campanha: "campanha" }));

function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// erros do painel vão para o registro (Ajustes › Registro de erros); quem grava é o background
const logErr = (where, msg, ctx = {}, stack = "") => chrome.runtime.sendMessage({ cmd: "logErr", where, msg: String(msg), ctx, stack: String(stack || "") }).catch(() => {});
window.addEventListener("error", e => logErr("painel", e.message || "erro não tratado", { arquivo: (e.filename || "").split("/").pop(), linha: e.lineno, tela: V.tab }, e.error?.stack));
window.addEventListener("unhandledrejection", e => logErr("painel", e.reason?.message || String(e.reason), { tela: V.tab }, e.reason?.stack));
const errosNovos = () => st.errors.filter(e => e.ts > (st.errorsSeen || 0)).length;
function relatorio() { // tudo que ajuda a reproduzir, sem os textos dos modelos nem a lista de grupos
  const c = cfg();
  return { assinatura: U.SIGN.por, produto: U.SIGN.produto, versao: VERSAO, geradoEm: new Date().toISOString(), navegador: navigator.userAgent, idioma: navigator.language,
    resumo: { grupos: st.groups.length, modelos: st.templates.length, campanhas: st.campaigns.length, limites: c.limits, pausa: [c.min, c.max] },
    erros: st.errors, historico: st.log.slice(0, 150) };
}
let toastT, undoFn, focusNext, caret = null; // caret: última posição do cursor no texto do modelo
function toast(msg, undo) {
  undoFn = undo;
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="lnk" data-a="undo">Desfazer</button>' : ""}`;
  t.className = "show";
  clearTimeout(toastT); toastT = setTimeout(() => t.className = "", undo ? 7000 : 3500);
}
// excluir com Desfazer em vez de confirm()
function removeWith(key, ids, label) {
  const prev = st[key];
  save({ [key]: prev.filter(x => !ids.includes(x.id)) });
  toast(label, () => save({ [key]: prev }));
}

// ================= peças
const empty = (icon, title, text, btn = "") => `<div class="empty">${ico(icon)}<b>${title}</b><span>${text}</span>${btn ? `<div class="empty-act">${btn}</div>` : ""}</div>`;
const chipT = t => `<span class="chip ${t}">${TYPES[t].label}</span>`;
const logLine = (e, full) => `<div class="logline"><i class="lv ${e.level}"></i><div><div class="m">${esc(e.msg)}</div><div class="meta">${full ? fmtT(e.ts) : ago(e.ts)}${e.camp ? " · " + esc(e.camp) : ""}</div></div></div>`;
const sched = c => {
  const s = c.schedule;
  if (!s?.enabled || !s.times?.length) return "Manual";
  const d = s.days.length === 7 ? "Todo dia" : s.days.length === 5 && [1, 2, 3, 4, 5].every(x => s.days.includes(x)) ? "Dias úteis" : [...s.days].sort().map(i => DAYS[i]).join(", ");
  return `${d} · ${[...s.times].sort().join(", ")}`;
};
const autoName = c => {
  const t = byId(st.templates, c.templateIds[0]);
  const extra = c.templateIds.length > 1 ? ` +${c.templateIds.length - 1}` : "";
  return c.type === "post" && t ? `${t.name}${extra}` : `${TYPES[c.type].label} · ${n1(c.groupIds.length, "grupo", "grupos")}`;
};
const liveCard = r => `<section class="card live"><div class="row"><div class="grow"><div class="lbl">Em execução</div><div class="title">${esc(r.label)}</div></div>
    <button class="btn dng" data-a="stop">${ico("stop")}Parar</button></div>
  <div class="prog"><i style="width:${r.total ? (r.done / r.total * 100) : 0}%"></i></div>
  <div class="row mut"><span class="mono">${r.done}/${r.total}</span><span class="clip grow">${esc(r.current || "iniciando…")}</span>${r.type !== "extract" ? `<span class="mono ok-t">${r.ok || 0} ok</span>${r.fail ? `<span class="mono err-t">${r.fail} falha(s)</span>` : ""}` : ""}</div></section>`;

// ================= Atualização (GitHub)
const VERSAO = chrome.runtime.getManifest().version;
const novaVersao = () => st.update && UPD.cmp(st.update.versao, VERSAO) > 0 ? st.update : null;
function vUpdate() {
  const u = novaVersao(), ok = st.updatedTo, s = V.upd || {};
  if (ok && UPD.cmp(ok.versao, VERSAO) === 0) return `<section class="card upd done"><div class="row top"><div class="grow"><div class="lbl">Atualizado</div><div class="nm">Você está na versão ${esc(ok.versao)}</div></div><button class="btn sm ghost ic" data-a="uSeen" aria-label="Fechar">${ico("x")}</button></div>
    ${ok.novidades?.length ? `<ul class="news">${ok.novidades.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}</section>`;
  if (!u) return "";
  return `<section class="card upd"><div class="lbl">Nova versão disponível</div><div class="nm">Versão ${esc(u.versao)} <span class="dim">· você usa a ${VERSAO}</span></div>
    ${u.novidades?.length ? `<ul class="news">${u.novidades.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
    ${s.err ? `<p class="note warn">${esc(s.err)}</p>` : ""}
    <div class="row acts-row"><button class="btn pri" data-a="uGo" ${s.busy ? "disabled" : ""}>${ico("down")}${s.busy ? esc(s.msg || "Atualizando…") : "Atualizar agora"}</button></div>
    ${V.pasta || s.busy ? "" : `<p class="hint mt6">Na primeira vez o Chrome pede a pasta da extensão (a mesma que foi carregada em chrome://extensions). Depois disso é um clique.</p>`}</section>`;
}

// ================= Início
function vHome() {
  const c = cfg(), r = st.run;
  const posts = st.templates.filter(t => t.kind === "post").length;
  const todo = !st.groups.length || !st.campaigns.length;
  const passo = (ok, titulo, texto, acao) => `<li class="${ok ? "ok" : ""}"><span class="tick">${ok ? ico("check") : ""}</span><div class="grow"><b>${titulo}</b><span>${texto}</span></div>${ok ? "" : acao}</li>`;
  const guia = todo ? `<div class="h">Primeiros passos</div><ol class="check">
      ${passo(st.groups.length > 0, "Traga seus grupos", st.groups.length ? n1(st.groups.length, "grupo na lista", "grupos na lista") : "Lê do Facebook os grupos em que você já participa.", `<button class="btn sm pri" data-a="xJoined">Importar</button>`)}
      ${passo(posts > 0, "Modelos prontos", posts ? `${n1(posts, "postagem pronta", "postagens prontas")} com imagem, site e WhatsApp.` : "Nenhum modelo de postagem.", `<button class="btn sm" data-a="tSeed">Restaurar</button>`)}
      ${passo(st.campaigns.length > 0, "Crie a primeira divulgação", "Modelo, grupos e horário em 3 passos.", `<button class="btn sm ${st.groups.length ? "pri" : ""}" data-a="cNew">Criar</button>`)}</ol>` : "";
  const hero = r ? liveCard(r) : `<section class="card hero"><svg class="hero-mf" aria-hidden="true"><use href="#mf"/></svg>
      <div class="lbl">${esc(c.empresa.nome)}</div><div class="title">Divulgue nos grupos do Facebook</div>
      <p class="sub">Escolha um modelo pronto, marque os grupos e publique agora ou deixe agendado.</p>
      <button class="btn pri lg" data-a="cNew">${ico("plus")}Nova divulgação</button></section>`;
  const meters = Object.keys(TYPES).map(t => {
    const u = used(t), l = c.limits[t], f = Math.min(10, Math.ceil(u / l * 10));
    return `<div class="meter"><div class="k">${TYPES[t].label}</div><div class="v">${u}<small> / ${l}</small></div>
      <div class="segs" role="img" aria-label="${u} de ${l} hoje">${Array.from({ length: 10 }, (_, i) => `<i class="${i < f ? (u >= l ? "hot" : "f") : ""}"></i>`).join("")}</div></div>`;
  }).join("");
  const next = st.campaigns.map(x => ({ x, at: U.nextRun(x.schedule) })).filter(n => n.at).sort((a, b) => a.at - b.at).slice(0, 4);
  const up = next.length ? next.map(({ x, at }) => `<div class="li"><div class="grow"><div class="nm">${esc(x.name)}</div><div class="meta">${chipT(x.type)}<span>${n1(x.groupIds.length, "grupo", "grupos")}</span></div></div><span class="t">${fmtDT(at)}</span></div>`).join("")
    : `<p class="hint">Nenhuma campanha agendada.</p>`;
  const rec = st.log.slice(0, 5).map(e => logLine(e)).join("") || `<p class="hint">Sem atividade ainda.</p>`;
  return `${hero}${guia}<div class="h">Hoje</div><div class="meters">${meters}</div>
    <div class="h">${ico("cal")}Próximas execuções</div>${up}
    <div class="h">Atividade recente <button class="btn sm ghost act" data-a="tab" data-t="hist">ver tudo</button></div>${rec}`;
}

// ================= Campanhas
function vCampList() {
  const list = st.campaigns.map(c => {
    const g = c.groupIds.filter(id => byId(st.groups, id)).length, t = c.templateIds.filter(id => byId(st.templates, id)).length;
    const n = U.nextRun(c.schedule), l = c.lastRun, busy = st.run?.id === c.id, on = !!c.schedule?.enabled;
    const first = c.type === "post" && byId(st.templates, c.templateIds[0]);
    return `<div class="card camp ${busy ? "busy" : ""}"><div class="row top">${first?.image ? `<img class="thumb" src="${esc(first.image)}" alt="">` : ""}
      <div class="grow"><div class="nm">${esc(c.name)}</div>
        <div class="meta">${chipT(c.type)}<span>${n1(g, "grupo", "grupos")}${c.type === "post" || c.type === "engage" ? ` · ${n1(t, "modelo", "modelos")}` : ""}</span></div></div>
      <label class="tog" title="${on ? "Agendamento ligado" : "Agendamento desligado"}"><input type="checkbox" data-a="cSched" data-id="${c.id}" ${on ? "checked" : ""} aria-label="Agendamento de ${esc(c.name)}"><i></i></label></div>
      <div class="hint line">${ico("cal")}${on ? esc(sched(c)) + (n ? ` · próxima ${fmtDT(n)}` : "") : "Sem agendamento"}</div>
      ${l ? `<div class="hint line"><i class="lv ${l.fail && !l.ok ? "err" : l.fail ? "warn" : "ok"}"></i>Última ${ago(l.at)}: ${l.ok} ok${l.fail ? `, ${l.fail} falha(s)` : ""} · ${esc(l.status)}</div>` : ""}
      ${busy ? `<div class="prog"><i style="width:${st.run.total ? (st.run.done / st.run.total * 100) : 0}%"></i></div>` : ""}
      <div class="row acts-row">${busy ? `<button class="btn sm dng" data-a="stop">${ico("stop")}Parar</button>` : `<button class="btn sm pri" data-a="cRun" data-id="${c.id}">${ico("play")}Executar agora</button>`}
        <button class="btn sm" data-a="cEdit" data-id="${c.id}">${ico("edit")}Editar</button><span class="grow"></span>
        <button class="btn sm ghost ic" data-a="cDup" data-id="${c.id}" aria-label="Duplicar" title="Duplicar">${ico("copy")}</button>
        <button class="btn sm ghost ic dng" data-a="cDel" data-id="${c.id}" aria-label="Excluir" title="Excluir">${ico("trash")}</button></div></div>`;
  }).join("");
  return `<div class="bar-top"><div class="grow"><h2 class="title">Campanhas</h2><p class="sub">${n1(st.campaigns.length, "campanha", "campanhas")}</p></div>
    <button class="btn pri" data-a="cNew">${ico("plus")}Nova</button></div>
    ${list || empty("camp", "Nenhuma campanha ainda", "Uma campanha junta modelo, grupos e horário.", `<button class="btn pri" data-a="cNew">${ico("plus")}Nova divulgação</button>`)}`;
}

const campGroups = () => { const q = V.cq.toLowerCase(); return st.groups.filter(g => (!V.ctag || g.tags?.includes(V.ctag)) && (!q || (g.name + g.id).toLowerCase().includes(q))); };
// erro que impede sair do passo n (1 conteúdo, 2 grupos, 3 horário); "" = pode seguir
function stepErr(c, n) {
  const tpl = c.templateIds.filter(id => byId(st.templates, id)), grp = c.groupIds.filter(id => byId(st.groups, id));
  if (n === 1) return c.type === "post" && !tpl.length ? "Escolha pelo menos um modelo de postagem."
    : c.type === "engage" && !c.doLike && !c.doComment ? "Marque curtir e/ou comentar."
    : c.type === "engage" && c.doComment && !tpl.length ? "Para comentar, escolha ao menos um modelo de comentário (ou desmarque Comentar)." : "";
  if (n === 2) return !grp.length && c.type !== "engage" ? "Escolha pelo menos um grupo." : "";
  const min = +c.min || 0, max = +c.max || 0;
  return min && max && min > max ? "A pausa mínima não pode ser maior que a máxima."
    : c.schedule.enabled && !c.schedule.days.length ? "Escolha ao menos um dia da semana."
    : c.schedule.enabled && !c.schedule.times.length ? "Adicione ao menos um horário." : "";
}

function stepContent(c) {
  const t = c.type, kind = t === "engage" ? "comment" : "post";
  const tpls = st.templates.filter(x => x.kind === kind);
  const acao = `<div class="field"><span class="lbl">O que fazer</span><div class="seg" role="group" aria-label="Ação">${Object.entries(TYPES).map(([k, v]) => `<button data-a="cType" data-t="${k}" aria-pressed="${t === k}">${v.label}</button>`).join("")}</div><span class="hint">${TYPES[t].hint}</span></div>`;
  if (t === "post") return `${acao}<div class="h">Modelos <span class="mono mut">${c.templateIds.length}</span><span class="act"><button class="btn sm ghost" data-a="cAllT">Todos</button><button class="btn sm ghost" data-a="cNoneT" ${c.templateIds.length ? "" : "disabled"}>Limpar</button></span></div>
    ${tpls.length ? `<div class="tgrid">${tpls.map(x => { const on = c.templateIds.includes(x.id); return `<button class="tcard ${on ? "on" : ""}" data-a="cTogT" data-id="${x.id}" aria-pressed="${on}">
        ${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy">` : `<div class="noimg">${esc(plain(x).slice(0, 90))}</div>`}<span class="mark">${ico("check")}</span>
        <span class="cap"><b>${esc(x.name)}</b>${x.publico ? `<small>${esc(x.publico)}</small>` : ""}</span></button>`; }).join("")}</div>`
      : empty("tpl", "Nenhum modelo de postagem", "Restaure os modelos prontos da Fibral ou crie o seu.", `<button class="btn pri" data-a="tSeed">Restaurar modelos prontos</button>`)}
    ${c.templateIds.length > 1 ? `<div class="field mt"><span class="lbl">Com mais de um modelo</span><div class="seg"><button data-a="cMode" data-m="seq" aria-pressed="${c.mode !== "rand"}">Alternar em ordem</button><button data-a="cMode" data-m="rand" aria-pressed="${c.mode === "rand"}">Sortear</button></div>
      <span class="hint">Cada grupo recebe um modelo diferente, o que reduz o risco de bloqueio por repetição.</span></div>` : ""}`;
  if (t === "engage") return `${acao}<div class="grid2"><div class="field"><span class="lbl">Ações</span><label class="sw"><input type="checkbox" ${bind("camp.doLike")} ${c.doLike ? "checked" : ""}>Curtir</label><label class="sw"><input type="checkbox" ${bind("camp.doComment")} ${c.doComment ? "checked" : ""}>Comentar</label></div>
      <div class="field"><label for="b-camp-perGroup">Posts por grupo</label><input type="number" min="1" max="50" ${bind("camp.perGroup", 'data-nr="1"')} value="${val("camp.perGroup")}"></div></div>
    ${c.doComment ? `<div class="h">Comentários <span class="mono mut">${c.templateIds.length}</span></div>
      ${tpls.length ? `<div class="pickbox">${tpls.map(x => `<label class="pick"><input type="checkbox" data-a="cTogT" data-id="${x.id}" ${c.templateIds.includes(x.id) ? "checked" : ""}><span class="grow"><b>${esc(x.name)}</b><small>${esc(plain(x))}</small></span></label>`).join("")}</div>`
        : `<p class="hint">Nenhum modelo de comentário. Crie na aba <button class="lnk" data-a="tab" data-t="tpl">Modelos</button>.</p>`}` : ""}`;
  if (t === "invite") return `${acao}<div class="field"><label for="b-camp-n">Amigos convidados por grupo</label><input type="number" min="1" max="50" ${bind("camp.n", 'data-nr="1"')} value="${val("camp.n")}"></div>`;
  return acao;
}

function stepGroups(c) {
  const tags = [...new Set(st.groups.flatMap(g => g.tags || []))].sort();
  const gs = campGroups(), memb = st.groups.filter(g => g.status === "membro");
  const fora = c.type === "post" ? c.groupIds.map(id => byId(st.groups, id)).filter(g => g && g.status !== "membro").length : 0;
  if (!st.groups.length) return `${c.type === "engage" ? `<p class="hint">Sem grupos, o engajamento acontece no seu feed inicial. Você já pode continuar.</p>` : ""}
    ${empty("groups", "Sua lista de grupos está vazia", "Traga do Facebook os grupos em que você já participa. Leva menos de um minuto.", `<button class="btn pri" data-a="xJoined">${ico("down")}Importar meus grupos</button> <button class="btn" data-a="gGoAdd">Colar links</button>`)}`;
  return `<div class="h">Grupos <span class="mono mut">${c.groupIds.length} de ${st.groups.length}</span></div>
    <div class="chips quick"><button class="chip btnchip" data-a="cMembG" ${memb.length ? "" : "disabled"}>Onde já participo (${memb.length})</button><button class="chip btnchip" data-a="cAllG">${V.cq || V.ctag ? `Os ${gs.length} do filtro` : `Todos (${st.groups.length})`}</button><button class="chip btnchip" data-a="cNoneG" ${c.groupIds.length ? "" : "disabled"}>Limpar</button></div>
    <div class="row gap6"><div class="srch grow">${ico("search")}<input type="text" ${bind("cq", 'placeholder="Buscar grupo" aria-label="Buscar grupo"')} value="${val("cq")}"></div>
      ${tags.length ? `<select ${bind("ctag", 'aria-label="Etiqueta" class="auto"')}><option value="">Etiqueta</option>${tags.map(x => `<option ${V.ctag === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : ""}</div>
    <div class="pickbox tall">${gs.map(g => `<label class="pick"><input type="checkbox" data-a="cTogG" data-id="${g.id}" ${c.groupIds.includes(g.id) ? "checked" : ""}><span class="grow clip">${esc(g.name)}</span><span class="chip ${g.status}">${STATUS[g.status] || g.status}</span></label>`).join("") || `<p class="hint pad">Nenhum grupo neste filtro.</p>`}</div>
    ${fora ? `<p class="note warn">${n1(fora, "grupo marcado ainda não consta como Membro", "grupos marcados ainda não constam como Membro")}. Só dá para postar onde você já participa; nos demais a postagem falha e fica registrada no histórico.</p>` : ""}`;
}

function stepWhen(c) {
  const d = cfg(), s = c.schedule, g = c.groupIds.filter(id => byId(st.groups, id)).length || (c.type === "engage" ? 1 : 0);
  const lim = d.limits[c.type], rest = Math.max(0, lim - used(c.type));
  const min = +c.min || d.min, max = +c.max || d.max;
  const each = c.type === "engage" ? (+c.perGroup || 5) * 12 + 10 : 15;
  const secs = g * each + Math.max(0, g - 1) * (min + max) / 2;
  const over = c.type !== "engage" && g > rest;
  return `<div class="field"><span class="lbl">Quando</span><div class="seg"><button data-a="cWhen" data-w="now" aria-pressed="${!s.enabled}">${ico("play")}Agora</button><button data-a="cWhen" data-w="sched" aria-pressed="${s.enabled}">${ico("cal")}Agendar</button></div></div>
    ${s.enabled ? `<div class="chips quick">${PRESETS.map(([l], i) => `<button class="chip btnchip" data-a="cPreset" data-i="${i}">${l}</button>`).join("")}</div>
      <div class="field"><span class="lbl">Dias</span><div class="days">${DAYS.map((x, i) => `<button data-a="cDay" data-d="${i}" aria-pressed="${s.days.includes(i)}">${x}</button>`).join("")}</div></div>
      <div class="field"><span class="lbl">Horários</span><div class="chips">${[...s.times].sort().map(h => `<span class="tchip">${h}<button data-a="cDelTime" data-h="${h}" aria-label="Remover ${h}">${ico("x")}</button></span>`).join("")}
        <span class="addtime"><input type="time" ${bind("newTime", 'aria-label="Novo horário"')} value="${esc(V.newTime || "09:00")}"><button class="btn sm" data-a="cAddTime">${ico("plus")}Adicionar</button></span></div>
      <span class="hint">O Chrome precisa estar aberto no horário. A campanha roda até 30 min depois do horário marcado.</span></div>` : ""}
    <div class="field"><label for="b-camp-name">Nome da campanha</label><input type="text" ${bind("camp.name", `data-nr="1" placeholder="${esc(autoName(c))}"`)} value="${val("camp.name")}"><span class="hint">Em branco, usa o nome sugerido.</span></div>
    <button class="lnk more" data-a="cAdv" aria-expanded="${V.adv}">${V.adv ? "Ocultar ritmo" : "Ajustar ritmo (pausas entre grupos)"}</button>
    ${V.adv ? `<div class="grid2"><div class="field"><label for="b-camp-min">Pausa mín (s)</label><input type="number" min="1" ${bind("camp.min", `data-nr="1" placeholder="${d.min}"`)} value="${val("camp.min")}"></div>
      <div class="field"><label for="b-camp-max">Pausa máx (s)</label><input type="number" min="1" ${bind("camp.max", `data-nr="1" placeholder="${d.max}"`)} value="${val("camp.max")}"></div></div>` : ""}
    <div class="sum"><div class="lbl">Resumo</div>
      <ul><li>${chipT(c.type)} em <b>${c.groupIds.length ? n1(c.groupIds.length, "grupo", "grupos") : "feed inicial"}</b>${c.type === "post" || (c.type === "engage" && c.doComment) ? ` com <b>${n1(c.templateIds.length, "modelo", "modelos")}</b>` : ""}</li>
      <li>${s.enabled ? `Agenda: <b>${esc(sched(c))}</b>` : "Começa <b>assim que você confirmar</b>"}</li>
      <li>Duração estimada: <b>${dur(secs)}</b> (pausas de ${min} a ${max} s)</li></ul>
      ${over ? `<p class="note warn">O limite diário de ${TYPES[c.type].label.toLowerCase()} é ${lim} e restam ${rest} hoje. A campanha para no limite e continua do grupo seguinte na próxima execução.</p>` : ""}</div>`;
}

function vCampEdit() {
  const c = V.camp, n = V.step, last = n === 3, now = !c.schedule.enabled;
  return `<div class="bar-top"><button class="btn ghost ic" data-a="cCancel" aria-label="Fechar">${ico("x")}</button><h2 class="title grow">${c.id ? "Editar campanha" : "Nova divulgação"}</h2></div>
    <ol class="steps">${STEPS.map((l, i) => `<li><button data-a="cStep" data-n="${i + 1}" class="${n === i + 1 ? "cur" : n > i + 1 ? "done" : ""}" ${n === i + 1 ? 'aria-current="step"' : ""}><span>${n > i + 1 ? ico("check") : i + 1}</span>${l}</button></li>`).join("")}</ol>
    ${V.err ? `<div class="err-msg" role="alert">${esc(V.err)}</div>` : ""}
    ${[stepContent, stepGroups, stepWhen][n - 1](c)}
    <div class="foot">${n > 1 ? `<button class="btn" data-a="cBack">${ico("back")}Voltar</button>` : `<button class="btn" data-a="cCancel">Cancelar</button>`}
      ${last ? `${now ? `<button class="btn" data-a="cSave">Só salvar</button>` : ""}<button class="btn pri grow" data-a="cSave" data-run="${now ? 1 : ""}">${now ? `${ico("play")}Executar agora` : `${ico("cal")}Salvar agendamento`}</button>`
        : `<button class="btn pri grow" data-a="cNext">Continuar${ico("next")}</button>`}</div>`;
}

// ================= Grupos (abas internas: Lista · Adicionar · Buscar · Entrar)
const GTABS = [["list", "Lista"], ["add", "Adicionar"], ["search", "Buscar"], ["join", "Entrar"]];
const PRIV = { publico: ["Livre", "livre", "Grupo público: entrada livre"], privado: ["Restrito", "restrito", "Grupo privado: exige aprovação de um admin"], "": ["Acesso ?", "unk", "Ainda não verificado. Use Verificar acesso"] };
const privChip = p => { const [l, c, t] = PRIV[p || ""]; return `<span class="chip ${c}" title="${t}">${l}</span>`; };
const origOf = g => g.origin || "manual";
const origins = () => [...new Set(st.groups.map(origOf))].sort();
const gFiltered = () => {
  const q = V.q.toLowerCase();
  return st.groups.filter(g => (!V.tag || g.tags?.includes(V.tag)) && (!V.stat || g.status === V.stat) &&
    (V.priv === "" || (V.priv === "?" ? !g.privacy : g.privacy === V.priv)) && (!V.orig || origOf(g) === V.orig) &&
    (!q || (g.name + " " + g.id + " " + (g.tags || []).join(" ")).toLowerCase().includes(q)));
};
const joinable = g => g.status === "novo";
const viewIds = () => (V.gtab === "join" ? gFiltered().filter(joinable) : gFiltered()).map(g => g.id);
const privOpts = cur => [["", "Acesso: todos"], ["publico", "Livre"], ["privado", "Restrito"], ["?", "Não verificado"]].map(([k, l]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${l}</option>`).join("");

function gRow(g, sel) {
  if (V.gedit?.id === g.id) return `<div class="card"><div class="field"><label for="b-gedit-name">Nome</label><input type="text" ${bind("gedit.name", 'data-nr="1"')} value="${val("gedit.name")}"></div>
    <div class="field"><label for="b-gedit-tags">Etiquetas (separadas por vírgula)</label><input type="text" ${bind("gedit.tags", 'data-nr="1" placeholder="ex.: pintores, construção DF"')} value="${val("gedit.tags")}"></div>
    <div class="grid2"><div class="field"><label for="b-gedit-status">Situação</label><select ${bind("gedit.status", 'data-nr="1"')}>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${V.gedit.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div class="field"><label for="b-gedit-privacy">Acesso</label><select ${bind("gedit.privacy", 'data-nr="1"')}>${[["", "Não verificado"], ["publico", "Livre"], ["privado", "Restrito"]].map(([k, l]) => `<option value="${k}" ${V.gedit.privacy === k ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
    <div class="row"><button class="btn sm pri" data-a="gEditSave">Salvar</button><button class="btn sm" data-a="gEditCancel">Cancelar</button></div></div>`;
  return `<div class="item ${sel ? "sel" : ""}"><input type="checkbox" data-a="gSel" data-id="${g.id}" ${sel ? "checked" : ""} aria-label="Selecionar ${esc(g.name)}">
    <div class="grow"><div class="nm clip" title="${esc(g.url)}">${esc(g.name)}</div><div class="meta">${privChip(g.privacy)}<span class="chip ${g.status}">${STATUS[g.status] || g.status}</span>
    ${(g.tags || []).map(t => `<span class="chip tag">${esc(t)}</span>`).join("")}</div>
    <div class="meta"><span>${esc(origOf(g))}</span><span class="mono">· ${n1(g.posts || 0, "post", "posts")}${g.lastPostAt ? " · " + ago(g.lastPostAt) : ""}</span></div></div>
    <div class="acts"><button class="btn ghost ic sm" data-a="gOpen" data-id="${g.id}" aria-label="Abrir no Facebook" title="Abrir no Facebook">${ico("ext")}</button>
    <button class="btn ghost ic sm" data-a="gEdit" data-id="${g.id}" aria-label="Editar" title="Editar">${ico("edit")}</button>
    <button class="btn ghost ic sm dng" data-a="gDel" data-id="${g.id}" aria-label="Excluir" title="Excluir">${ico("trash")}</button></div></div>`;
}
const selBar = (n, total) => `<div class="row wrap selbar"><button class="btn sm" data-a="gSelAll" ${total ? "" : "disabled"}>Selecionar todos (${total})</button>
  <button class="btn sm ghost" data-a="gSelNone" ${V.sel.length ? "" : "disabled"}>Limpar seleção</button><span class="mono mut push">${n} selecionado(s)</span></div>`;

function filterBar() {
  const tags = [...new Set(st.groups.flatMap(g => g.tags || []))].sort(), os = origins();
  return `<div class="srch">${ico("search")}<input type="text" ${bind("q", 'placeholder="Buscar nome, link ou etiqueta" aria-label="Buscar grupos"')} value="${val("q")}"></div>
    <div class="filters"><select ${bind("priv", 'aria-label="Tipo de acesso"')}>${privOpts(V.priv)}</select>
      <select ${bind("stat", 'aria-label="Situação"')}><option value="">Situação: todas</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${V.stat === k ? "selected" : ""}>${v}</option>`).join("")}</select>
      ${os.length > 1 ? `<select ${bind("orig", 'aria-label="Origem" class="wide"')}><option value="">Origem: todas</option>${os.map(o => `<option ${V.orig === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>` : ""}</div>
    ${tags.length ? `<div class="chips tags">${tags.map(t => `<button class="chip tag btnchip ${V.tag === t ? "on" : ""}" data-a="gTag" data-t="${esc(t)}" aria-pressed="${V.tag === t}">${esc(t)}</button>`).join("")}</div>` : ""}`;
}

function gListView() {
  if (!st.groups.length) return empty("groups", "Nenhum grupo na lista", "Comece trazendo do Facebook os grupos em que você já participa.", `<button class="btn pri" data-a="xJoined">${ico("down")}Importar meus grupos</button> <button class="btn" data-a="gTab" data-t="add">Colar links</button>`);
  const all = gFiltered(), list = all.slice(0, V.more), sel = V.sel.filter(id => byId(st.groups, id));
  return `${filterBar()}${selBar(sel.length, all.length)}
    ${sel.length ? `<div class="bulk"><span class="n">${sel.length} SEL.</span>
      <input type="text" ${bind("bulkTag", 'placeholder="etiqueta" aria-label="Etiqueta para aplicar"')} value="${val("bulkTag")}"><button class="btn sm" data-a="gBulkTag">Etiquetar</button>
      <select ${bind("bulkStat", 'aria-label="Mudar situação"')} data-act-change="gBulkStat"><option value="">Situação…</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      <button class="btn sm pri" data-a="gCampaign">${ico("camp")}Divulgar nestes</button>
      <button class="btn sm" data-a="gCheck" title="Descobre se cada grupo é livre ou restrito">Verificar acesso</button>
      <button class="btn sm" data-a="gJoin">Entrar</button>
      <button class="btn sm" data-a="gExport" data-f="csv" data-sel="1">${ico("down")}Exportar</button><button class="btn sm dng" data-a="gDelSel">${ico("trash")}Excluir</button></div>` : ""}
    ${list.map(g => gRow(g, sel.includes(g.id))).join("") || empty("search", "Nada encontrado", "Ajuste a busca ou os filtros.")}
    ${all.length > V.more ? `<button class="btn block" data-a="gMore">Mostrar mais (${all.length - V.more})</button>` : ""}`;
}

function gAddView() {
  return `<div class="field"><label for="b-add">Colar links (um por linha; opcional <span class="mono">Nome | link</span>)</label>
      <textarea rows="5" ${bind("add", 'data-nr="1" placeholder="https://www.facebook.com/groups/..."')}>${val("add")}</textarea></div>
    <button class="btn pri" data-a="gAdd">${ico("plus")}Adicionar à lista</button>
    <div class="h">Arquivos</div>
    <div class="row wrap"><button class="btn" data-a="gImport">${ico("up")}Importar JSON / CSV / TXT</button><button class="btn" data-a="gExport" data-f="csv">${ico("down")}Exportar CSV</button><button class="btn" data-a="gExport" data-f="json">${ico("down")}Exportar JSON</button></div>
    <p class="hint mt6">A exportação segue os filtros da aba Lista (${n1(gFiltered().length, "grupo", "grupos")}).</p>`;
}

function gSearchView() {
  const busy = st.run?.type === "extract";
  const found = st.extracted.map(x => ({ ...x, have: !!byId(st.groups, x.id) }));
  const shown = found.filter(x => V.xpriv === "" || (V.xpriv === "?" ? !x.privacy : x.privacy === V.xpriv));
  const fresh = shown.filter(x => !x.have), xsel = V.xsel.filter(id => found.some(x => x.id === id));
  return `<div class="seg">${[["joined", "Meus grupos"], ["search", "Palavra-chave"], ["page", "Esta página"]].map(([k, l]) => `<button data-a="xSrc" data-s="${k}" aria-pressed="${V.ext.src === k}">${l}</button>`).join("")}</div>
    ${V.ext.src === "search" ? `<div class="field mt"><input type="text" ${bind("ext.query", 'data-nr="1" placeholder="Palavra-chave, ex.: construção civil DF" aria-label="Palavra-chave"')} value="${val("ext.query")}"></div>` : `<p class="hint mt mb">${V.ext.src === "joined" ? "Lê a página “Seus grupos” do Facebook e traz todos em que você participa." : "Lê os links de grupos da aba atual do Facebook."}</p>`}
    ${V.ext.src !== "joined" ? `<div class="field"><span class="lbl">Tipo de entrada</span><div class="seg" role="group" aria-label="Tipo de entrada">${[["", "Todos"], ["publico", "Só livres"], ["privado", "Só restritos"]].map(([k, l]) => `<button data-a="xPriv" data-p="${k}" aria-pressed="${V.ext.priv === k}">${l}</button>`).join("")}</div>
      <span class="hint">${{ "": "Traz qualquer grupo encontrado.", publico: "Só grupos públicos, em que a entrada é direta.", privado: "Só grupos privados, em que um admin aprova o pedido." }[V.ext.priv]}</span></div>` : ""}
    <button class="btn pri" data-a="xRun" ${busy ? "disabled" : ""}>${ico("search")}${busy ? "Lendo o Facebook…" : "Buscar grupos"}</button>
    ${found.length ? `<div class="h">Resultado${st.extractedQuery ? ` · “${esc(st.extractedQuery)}”` : ""}${st.extractedPriv ? ` · ${st.extractedPriv === "publico" ? "só livres" : "só restritos"}` : ""}</div>
      <div class="row gap6 mb"><select class="grow" ${bind("xpriv", 'aria-label="Filtrar resultado por acesso"')}>${privOpts(V.xpriv)}</select><span class="mono mut nowrap" title="${shown.length} no filtro">${fresh.length} novo(s)</span></div>
      <div class="row wrap mb"><button class="btn sm" data-a="xAll" ${fresh.length ? "" : "disabled"}>Selecionar todos (${fresh.length})</button><button class="btn sm ghost" data-a="xNone" ${xsel.length ? "" : "disabled"}>Limpar seleção</button><button class="btn sm ghost dng push" data-a="xClear">Descartar</button></div>
      <div class="pickbox tall">${shown.map(x => `<label class="pick"><input type="checkbox" data-a="xSel" data-id="${esc(x.id)}" ${xsel.includes(x.id) ? "checked" : ""} ${x.have ? "disabled" : ""}><span class="grow clip">${esc(x.name)}</span>${privChip(x.privacy)}${x.have ? '<span class="chip">na lista</span>' : ""}</label>`).join("") || '<p class="hint pad">Nenhum resultado neste filtro.</p>'}</div>
      <button class="btn pri block mt" data-a="xAdd" ${xsel.length ? "" : "disabled"}>Adicionar ${xsel.length} à lista</button>` : ""}`;
}

function gJoinView() {
  const c = cfg(), u = used("join"), l = c.limits.join, busy = st.run && st.run.type !== "extract";
  const novos = st.groups.filter(joinable), cnt = { livre: novos.filter(g => g.privacy === "publico").length, restrito: novos.filter(g => g.privacy === "privado").length, unk: novos.filter(g => !g.privacy).length };
  const cands = gFiltered().filter(joinable), sel = V.sel.filter(id => joinable(byId(st.groups, id) || {}));
  const logs = st.log.filter(e => e.camp === "Entrar em grupos" || e.camp === "Verificar acesso").slice(0, 5);
  return `<div class="card"><div class="row"><div class="grow"><div class="lbl">Entradas hoje</div><div class="title mono">${u}<span class="dim small"> / ${l}</span></div></div>
      <div class="hint right">${cnt.livre} livre(s)<br>${cnt.restrito} restrito(s)<br>${cnt.unk} não verificado(s)</div></div></div>
    <p class="hint mb"><b>Livre</b>: grupo público, entra direto. <b>Restrito</b>: grupo privado, envia um pedido e fica <b>Pendente</b> até um admin aprovar. Grupos com perguntas são pulados.</p>
    <div class="h">Escolher grupos</div>
    <div class="chips quick"><button class="chip btnchip" data-a="gQuick" data-k="livre" ${cnt.livre ? "" : "disabled"}>Só livres (${cnt.livre})</button><button class="chip btnchip" data-a="gQuick" data-k="restrito" ${cnt.restrito ? "" : "disabled"}>Só restritos (${cnt.restrito})</button><button class="chip btnchip" data-a="gQuick" data-k="unk" ${cnt.unk ? "" : "disabled"}>Não verificados (${cnt.unk})</button></div>
    ${filterBar()}${selBar(sel.length, cands.length)}
    <div class="row mb"><button class="btn pri grow" data-a="gJoin" ${sel.length && !busy ? "" : "disabled"}>${ico("plus")}Entrar em ${n1(sel.length, "grupo", "grupos")}</button>
      <button class="btn" data-a="gCheck" ${sel.length && !busy ? "" : "disabled"} title="Abre cada grupo e descobre se é livre ou restrito">Verificar acesso</button></div>
    ${cands.slice(0, V.more).map(g => gRow(g, sel.includes(g.id))).join("") || empty("groups", "Nenhum grupo para entrar", "Só aparecem grupos com situação Novo. Ajuste os filtros ou busque grupos por palavra-chave.")}
    ${logs.length ? `<div class="h">Últimos resultados</div>${logs.map(e => logLine(e)).join("")}` : ""}`;
}

function vGroups() {
  const n = { list: st.groups.length, join: st.groups.filter(joinable).length };
  return `<div class="bar-top"><div class="grow"><h2 class="title">Grupos</h2><p class="sub">${n1(st.groups.length, "grupo", "grupos")} · ${st.groups.filter(g => g.status === "membro").length} onde você participa</p></div></div>
    <div class="subtabs" role="tablist" aria-label="Funções de grupos">${GTABS.map(([k, l]) => `<button role="tab" data-a="gTab" data-t="${k}" aria-selected="${V.gtab === k}">${l}${n[k] ? `<span class="mono">${n[k]}</span>` : ""}</button>`).join("")}</div>
    ${{ list: gListView, add: gAddView, search: gSearchView, join: gJoinView }[V.gtab]()}`;
}

// ================= Modelos
const fbPrev = (t, text) => `<div class="fbprev"><div class="fb-h"><svg aria-hidden="true"><use href="#mf"/></svg><div><b>${esc(cfg().empresa.nome)}</b><small>Prévia · como aparece no grupo</small></div></div>
  <div class="fb-t">${esc(text).replace(/(https?:\/\/[^\s<]+)/g, '<span class="fb-l">$1</span>')}</div>${t.image ? `<img src="${esc(t.image)}" alt="Imagem do modelo">` : ""}</div>`;

function vTplEdit() {
  const t = V.tpl, k = t.kind, known = SEED.paginas.some(([p]) => p === (t.link || "/"));
  if (V.pick) return `<div class="bar-top"><button class="btn ghost ic" data-a="tPickNo" aria-label="Voltar">${ico("back")}</button><h2 class="title grow">Escolher imagem</h2></div>
    <div class="tgrid">${SEED.artes.map(([src, nome]) => `<button class="tcard ${t.image === src ? "on" : ""}" data-a="tPick" data-src="${src}"><img src="${src}" alt="${esc(nome)}" loading="lazy"><span class="mark">${ico("check")}</span><span class="cap"><b>${esc(nome)}</b></span></button>`).join("")}</div>
    <div class="row wrap mt"><button class="btn" data-a="tImg">${ico("up")}Enviar outra imagem</button>${t.image ? `<button class="btn dng" data-a="tImgDel">Sem imagem</button>` : ""}</div>`;
  return `<div class="bar-top"><button class="btn ghost ic" data-a="tCancel" aria-label="Voltar">${ico("back")}</button><h2 class="title grow">${t.id ? "Editar" : "Novo"} modelo de ${k === "post" ? "postagem" : "comentário"}</h2></div>
    ${V.err ? `<div class="err-msg" role="alert">${esc(V.err)}</div>` : ""}
    <div class="field"><label for="b-tpl-name">Nome</label><input type="text" ${bind("tpl.name", 'data-nr="1" placeholder="Ex.: Oferta para pintores"')} value="${val("tpl.name")}"></div>
    <div class="field"><label for="b-tpl-text">Texto</label><textarea rows="${k === "post" ? 9 : 4}" ${bind("tpl.text", 'data-nr="1" placeholder="Escreva o texto…"')}>${val("tpl.text")}</textarea>
      <div class="vars" role="group" aria-label="Inserir variável">${VARS.map(([v, l]) => `<button class="vchip" data-a="tVar" data-v="${v}" title="Insere {${v}}">+ ${l}</button>`).join("")}</div>
      <span class="hint">As variáveis são trocadas pelos dados de <button class="lnk" data-a="tab" data-t="set">Ajustes › Empresa</button>. Para variar o texto: <span class="mono">{Olá|Bom dia}</span> sorteia uma opção a cada publicação.</span></div>
    ${k === "post" ? `<div class="field"><label for="b-tpl-link">${ico("link")}Link do modelo (variável {link})</label><select ${bind("tpl.link")}>${SEED.paginas.map(([p, l]) => `<option value="${p}" ${(t.link || "/") === p ? "selected" : ""}>${l}</option>`).join("")}<option value="custom" ${known ? "" : "selected"}>Outro link…</option></select>
        ${known ? "" : `<input type="url" class="mt6" ${bind("tpl.custom", 'data-nr="1" placeholder="https://… ou /pagina-do-site" aria-label="Outro link"')} value="${val("tpl.custom")}">`}</div>
      <div class="field"><span class="lbl">Imagem</span><div class="row">${t.image ? `<img class="thumb big" src="${esc(t.image)}" alt="Imagem do modelo">` : `<div class="thumb big none">sem imagem</div>`}
        <div class="col"><button class="btn sm" data-a="tPickOpen">${ico("tpl")}${t.image ? "Trocar imagem" : "Escolher imagem"}</button>${t.image ? `<button class="btn sm ghost dng" data-a="tImgDel">Remover</button>` : ""}</div></div></div>` : ""}
    <div class="h">Prévia <span class="act"><button class="btn sm ghost" data-a="tPrev">${ico("refresh")}Outra variação</button><button class="btn sm ghost" data-a="tCopy">${ico("copy")}Copiar</button></span></div>
    ${fbPrev(k === "post" ? t : {}, V.prev || "(texto vazio)")}
    <div class="foot"><button class="btn" data-a="tCancel">Cancelar</button><button class="btn pri grow" data-a="tSave">Salvar modelo</button></div>`;
}

function vTpl() {
  if (V.tpl) return vTplEdit();
  const k = V.tplKind, list = st.templates.filter(t => t.kind === k);
  const usedIn = t => st.campaigns.filter(c => c.templateIds.includes(t.id)).length;
  const acts = t => `<button class="btn ghost ic sm" data-a="tEdit" data-id="${t.id}" aria-label="Editar" title="Editar">${ico("edit")}</button>
    <button class="btn ghost ic sm" data-a="tDup" data-id="${t.id}" aria-label="Duplicar" title="Duplicar">${ico("copy")}</button>
    <button class="btn ghost ic sm dng" data-a="tDel" data-id="${t.id}" aria-label="Excluir" title="Excluir">${ico("trash")}</button>`;
  const rows = k === "post" ? `<div class="tlist">${list.map(t => `<article class="tpl">${t.image ? `<img src="${esc(t.image)}" alt="" loading="lazy">` : `<div class="noimg">sem imagem</div>`}
      <div class="grow"><div class="nm">${esc(t.name)}</div><div class="meta">${t.ready ? '<span class="chip ready">Pronto</span>' : ""}${t.publico ? `<span class="chip">${esc(t.publico)}</span>` : ""}${usedIn(t) ? `<span>em ${n1(usedIn(t), "campanha", "campanhas")}</span>` : ""}</div>
        <p class="txt">${esc(plain(t))}</p>
        <div class="row gap6"><button class="btn sm pri" data-a="tUse" data-id="${t.id}">${ico("camp")}Divulgar</button><span class="grow"></span>${acts(t)}</div></div></article>`).join("")}</div>`
    : list.map(t => `<div class="item two"><div class="grow"><div class="nm">${esc(t.name)}${t.ready ? ' <span class="chip ready">Pronto</span>' : ""}</div><p class="txt">${esc(plain(t))}</p></div><div class="acts">${acts(t)}</div></div>`).join("");
  const faltam = SEED.templates.filter(s => !byId(st.templates, s.id)).length;
  return `<div class="bar-top"><div class="grow"><h2 class="title">Modelos</h2><p class="sub">Textos e imagens prontos para as campanhas</p></div><button class="btn pri" data-a="tNew">${ico("plus")}Novo</button></div>
    <div class="seg mb"><button data-a="tKind" data-k="post" aria-pressed="${k === "post"}">Postagens</button><button data-a="tKind" data-k="comment" aria-pressed="${k === "comment"}">Comentários</button></div>
    ${rows || empty("tpl", "Nenhum modelo", k === "post" ? "Crie o texto e a imagem que serão publicados nos grupos." : "Crie comentários curtos; use {a|b} para variar.", `<button class="btn pri" data-a="tNew">${ico("plus")}Criar modelo</button>`)}
    ${faltam ? `<button class="btn block mt" data-a="tSeed">${ico("refresh")}Restaurar ${n1(faltam, "modelo pronto", "modelos prontos")} da Fibral</button>` : ""}`;
}

// ================= Histórico
function vHist() {
  const q = V.hq.toLowerCase();
  const list = st.log.filter(e => (!V.hl || e.level === V.hl) && (!q || (e.msg + e.camp).toLowerCase().includes(q)));
  return `<div class="bar-top"><button class="btn ghost ic" data-a="tab" data-t="home" aria-label="Voltar">${ico("back")}</button><div class="grow"><h2 class="title">Histórico</h2><p class="sub">${n1(st.log.length, "registro", "registros")}</p></div>
    <button class="btn sm" data-a="hExport" ${list.length ? "" : "disabled"}>${ico("down")}CSV</button><button class="btn sm dng" data-a="hClear" ${st.log.length ? "" : "disabled"}>${ico("trash")}Limpar</button></div>
    <div class="row gap6 mb"><div class="srch grow">${ico("search")}<input type="text" ${bind("hq", 'placeholder="Buscar no histórico" aria-label="Buscar no histórico"')} value="${val("hq")}"></div>
      <select ${bind("hl", 'aria-label="Nível" class="auto"')}>${[["", "Todos"], ["ok", "Sucesso"], ["err", "Erros"], ["warn", "Avisos"], ["info", "Info"]].map(([k, l]) => `<option value="${k}" ${V.hl === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    ${list.slice(0, 300).map(e => logLine(e, true)).join("") || empty("hist", "Sem registros", "As execuções aparecem aqui.")}`;
}

// ================= Registro de erros
const ONDE = { facebook: "Facebook", executor: "Executor", painel: "Painel", atualizacao: "Atualização" };
function vErr() {
  const list = st.errors;
  return `<div class="bar-top"><button class="btn ghost ic" data-a="tab" data-t="set" aria-label="Voltar">${ico("back")}</button><div class="grow"><h2 class="title">Registro de erros</h2><p class="sub">${n1(list.length, "erro registrado", "erros registrados")} · versão ${VERSAO}</p></div></div>
    <p class="hint mb">Cada falha fica guardada com o contexto da página. Envie o relatório para o suporte: é com ele que a correção sai numa próxima atualização.</p>
    <div class="row wrap mb"><button class="btn pri" data-a="eExport" ${list.length ? "" : "disabled"}>${ico("down")}Baixar relatório</button><button class="btn" data-a="eCopy" ${list.length ? "" : "disabled"}>${ico("copy")}Copiar</button><button class="btn dng push" data-a="eClear" ${list.length ? "" : "disabled"}>${ico("trash")}Limpar</button></div>
    ${list.slice(0, 200).map((e, i) => { const open = V.eopen === e.ts + ":" + i; return `<div class="errline"><button class="errh" data-a="eOpen" data-k="${e.ts}:${i}" aria-expanded="${open}"><i class="lv err"></i><span class="grow"><span class="m">${esc(e.msg)}</span><span class="meta">${fmtT(e.ts)} · <span class="chip">${ONDE[e.where] || esc(e.where)}</span> v${esc(e.v || "?")}${e.ctx?.grupo ? " · " + esc(e.ctx.grupo) : ""}</span></span></button>
      ${open ? `<pre class="errd">${esc(JSON.stringify(e.ctx || {}, null, 1))}${e.stack ? "\n\n" + esc(e.stack) : ""}</pre>` : ""}</div>`; }).join("")
      || empty("check", "Nenhum erro registrado", "Quando uma ação falhar por defeito ou mudança no Facebook, ela aparece aqui.")}`;
}

// ================= Ajustes
function vSet() {
  const c = cfg(), e = c.empresa;
  const num = (path, v, lbl, max = 999) => `<div class="field"><label for="s-${path}">${lbl}</label><input type="number" id="s-${path}" min="1" max="${max}" data-s="${path}" value="${v}"></div>`;
  const txt = (k, lbl, ph = "", type = "text") => `<div class="field"><label for="e-${k}">${lbl}</label><input type="${type}" id="e-${k}" data-e="${k}" value="${esc(e[k])}" placeholder="${ph}"></div>`;
  return `<div class="bar-top"><h2 class="title grow">Ajustes</h2></div>
    <div class="h">Empresa</div>
    <p class="hint mb">Estes dados preenchem as variáveis dos modelos. Mudou o número? Troque aqui e todos os textos acompanham.</p>
    ${txt("nome", "Nome ({empresa})")}${txt("site", "Site ({site} e {link})", "https://", "url")}
    <div class="grid2">${txt("telefone", "Telefone ({telefone})", "(61) 90000-0000")}${txt("whatsapp", "WhatsApp com DDI", "5561900000000", "tel")}</div>
    ${txt("cidade", "Cidade ({cidade})")}
    <label class="sw"><input type="checkbox" data-e="utm" ${e.utm ? "checked" : ""}>Marcar os links com UTM (mede no Analytics as visitas vindas dos grupos)</label>
    <p class="hint mt6">Exemplo de link: <span class="mono break">${esc(U.vars(e, { link: "/produtos", campanha: "nome da campanha" }).link)}</span></p>
    <div class="h">Ritmo padrão</div>
    <div class="grid2">${num("min", c.min, "Pausa mín entre grupos (s)")}${num("max", c.max, "Pausa máx entre grupos (s)")}</div>
    <div class="h">Limite diário (segurança da conta)</div>
    <div class="grid2">${Object.keys(TYPES).map(t => num("limits." + t, c.limits[t], TYPES[t].label)).join("")}</div>
    ${num("maxFails", c.maxFails, "Parar a campanha após N falhas seguidas", 20)}
    <p class="hint">Limites baixos e pausas longas reduzem o risco de o Facebook restringir a conta. Os contadores zeram à meia-noite.</p>
    <div class="h">Atualizações</div>
    <p class="hint mb">Versão instalada: <b class="mono">${VERSAO}</b>${novaVersao() ? ` · disponível: <b class="mono">${esc(novaVersao().versao)}</b>` : st.updateChecked ? ` · conferido ${ago(st.updateChecked)}, está em dia` : ""}<br>Pasta da extensão: ${V.pasta ? `<b>${esc(V.pasta)}</b> (conectada)` : "ainda não conectada"}</p>
    <div class="row wrap"><button class="btn" data-a="uCheck" ${V.upd?.busy ? "disabled" : ""}>${ico("refresh")}Verificar agora</button><button class="btn" data-a="uPasta">${V.pasta ? "Trocar pasta" : "Conectar pasta"}</button></div>
    <p class="hint mt6">A extensão procura versão nova a cada 6 horas. Com a pasta conectada, atualizar é um clique.</p>
    <div class="h">Dados</div>
    <div class="row wrap"><button class="btn" data-a="tab" data-t="hist">${ico("hist")}Histórico</button><button class="btn ${errosNovos() ? "dng" : ""}" data-a="eView">${ico("x")}Registro de erros${st.errors.length ? ` (${st.errors.length})` : ""}</button><button class="btn" data-a="backup">${ico("down")}Exportar backup</button><button class="btn" data-a="restore">${ico("up")}Restaurar backup</button></div>
    <p class="hint mt6">O backup inclui grupos, modelos, campanhas e ajustes. Tudo fica só neste navegador.</p>
    <div class="sep"></div>
    ${V.resetAsk ? `<div class="row"><button class="btn fill-dng" data-a="reset">Confirmar: apagar tudo</button><button class="btn" data-a="resetNo">Cancelar</button></div>`
      : `<button class="btn dng" data-a="resetAsk">${ico("trash")}Apagar todos os dados</button>`}
    <div class="about"><svg aria-hidden="true"><use href="#mf"/></svg><div><b>${esc(U.SIGN.produto)}</b><span>Versão ${VERSAO} · Facebook Grupos</span></div></div>`;
}

// ================= render
const VIEWS = { home: vHome, camp: () => V.camp ? vCampEdit() : vCampList(), groups: vGroups, tpl: vTpl, hist: vHist, set: vSet, err: vErr };
// assinatura 61labs.com.br no rodapé de todas as telas
const SIGN = `<footer class="sign">Desenvolvido por <a href="${U.SIGN.url}" target="_blank" rel="noopener">${U.SIGN.por}</a></footer>`;
function render() {
  const a = document.activeElement, id = focusNext?.id || a?.id, pos = focusNext?.pos ?? a?.selectionStart, app = $("#app"), top = app.scrollTop;
  const r = st.run, tab = V.tab === "hist" ? "home" : V.tab === "err" ? "set" : V.tab, novos = errosNovos();
  focusNext = null;
  $("#rail").className = r ? "on" : "";
  $("#hdr").innerHTML = `<div class="brand"><svg class="logo" role="img" aria-label="MF Metalúrgica Fibral"><use href="#mf"/></svg><div><b>FIBRAL</b><span>Divulgação em grupos</span></div></div>
    <div class="pill ${r ? "on" : ""}"><i class="dot"></i><span>${r ? `${esc(r.label)} ${r.done}/${r.total}` : "Pronto"}</span></div>
    ${r ? `<button class="btn sm dng ic" data-a="stop" aria-label="Parar execução" title="Parar">${ico("stop")}</button>` : ""}`;
  $("#tabs").innerHTML = TABS.map(([k, l, i]) => `<button data-a="tab" data-t="${k}" ${tab === k ? 'aria-current="page"' : ""}>${ico(i)}${l}${k === "set" && novos ? `<b class="dotn" title="${novos} erro(s) novo(s)">${novos > 9 ? "9+" : novos}</b>` : ""}</button>`).join("");
  app.innerHTML = (V.camp || V.tpl ? "" : vUpdate()) + VIEWS[V.tab]() + SIGN;
  app.scrollTop = top;
  if (id) { const n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }
}
const goTop = () => { $("#app").scrollTop = 0; };

// ================= ações
const normTags = s => [...new Set(String(s || "").split(",").map(x => x.trim()).filter(Boolean))];
function addGroups(items, status = "novo", origin = "manual") {
  const have = new Set(st.groups.map(g => g.id)), fresh = [];
  for (const x of items) {
    if (!x || have.has(x.id)) continue;
    have.add(x.id);
    fresh.push({ id: x.id, url: x.url, name: x.name || x.id, tags: x.tags || [], status: x.status || status, privacy: x.privacy || "", origin: x.origin || origin, addedAt: Date.now(), lastPostAt: null, posts: 0 });
  }
  if (fresh.length) save({ groups: [...st.groups, ...fresh] });
  return { added: fresh.length, dup: items.length - fresh.length };
}
function parseLines(text) {
  return text.split("\n").map(l => l.trim()).filter(Boolean).map(l => {
    const [name, link] = l.includes("|") ? l.split("|").map(s => s.trim()) : [null, l];
    const g = U.groupUrl(link);
    return g && { ...g, name };
  }).filter(Boolean);
}
function importText(text) {
  try {
    const j = JSON.parse(text), arr = Array.isArray(j) ? j : j.groups || [];
    return arr.map(x => { const g = U.groupUrl(x.url || x); return g && { ...g, name: x.name, tags: x.tags, status: x.status, privacy: x.privacy, origin: x.origin }; }).filter(Boolean);
  } catch {}
  if (/^\s*[\w ]*(name|nome)[\w ,]*url/i.test(text.split("\n")[0]))
    return U.parseCsv(text).map(r => { const g = U.groupUrl(r.url); return g && { ...g, name: r.name || r.nome, tags: normTags((r.tags || "").replace(/;/g, ",")), status: STATUS[r.status] ? r.status : "novo", privacy: ["publico", "privado"].includes(r.privacy) ? r.privacy : "", origin: r.origin }; }).filter(Boolean);
  return parseLines(text);
}
const newCamp = (o = {}) => ({ name: "", type: "post", groupIds: [], templateIds: [], mode: "seq", perGroup: 5, n: 10, doLike: true, doComment: true, min: "", max: "",
  schedule: { enabled: false, times: [], days: [1, 2, 3, 4, 5] }, ...o });
const openCamp = (c, step = 1) => { V.tab = "camp"; V.camp = c; V.step = step; V.err = ""; V.cq = ""; V.ctag = ""; V.adv = !!(c.min || c.max); goTop(); };
const toNum = v => v === "" || v == null ? null : Math.max(1, +v);
async function activeFbTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  return t?.url?.startsWith("https://www.facebook.com/") ? t.id : null;
}
const extract = (source, query = "", tabId = null, priv = "") => { V.xsel = []; V.xpriv = ""; chrome.runtime.sendMessage({ cmd: "extract", source, query, tabId, priv }); toast("Lendo o Facebook… uma aba será usada"); };

const ACT = {
  tab: d => { V.tab = d.t; V.camp = null; V.tpl = null; V.pick = false; V.err = ""; V.resetAsk = false; goTop(); },
  undo: () => { undoFn?.(); $("#toast").className = ""; },
  stop: () => chrome.runtime.sendMessage({ cmd: "stop" }),

  // atualização
  uGo: async () => {
    V.upd = { busy: true, msg: "Preparando…" }; render();
    try {
      const dir = await UPD.folder(true); V.pasta = dir.name;
      const info = await UPD.info();
      if (UPD.cmp(info.versao, VERSAO) <= 0) { await save({ update: null }); UPD.badge(null); V.upd = null; return toast("Você já está na versão mais recente"); }
      await UPD.apply(info, dir, msg => { V.upd.msg = msg; render(); });
      await save({ update: null, updatedTo: { versao: info.versao, novidades: info.novidades || [] } });
      UPD.badge(null); V.upd.msg = "Reiniciando…"; render();
      setTimeout(() => chrome.runtime.reload(), 500); // relê os arquivos novos; o painel fecha e é só abrir de novo
    } catch (e) { if (e.name !== "AbortError") logErr("atualizacao", e.message, { de: VERSAO, para: st.update?.versao || "" }, e.stack); V.upd = { err: e.name === "AbortError" ? "Nenhuma pasta foi escolhida. Clique em Atualizar agora e selecione a pasta da extensão." : `Não foi possível atualizar: ${e.message}` }; }
  },
  uCheck: async () => {
    const r = await chrome.runtime.sendMessage({ cmd: "checkUpdate" });
    toast(r?.err ? `Falha ao verificar: ${r.err}` : r?.update ? `Versão ${r.update.versao} disponível` : "Você já está na versão mais recente");
  },
  uPasta: async () => { try { const d = await UPD.folder(true, true); V.pasta = d.name; toast("Pasta conectada: atualizações em um clique"); } catch (e) { if (e.name !== "AbortError") toast(e.message); } },
  uSeen: () => save({ updatedTo: null }),

  // campanhas (assistente em 3 passos)
  // já abre com os grupos em que você participa marcados: é o caso mais comum de postagem
  cNew: () => openCamp(newCamp({ groupIds: st.groups.filter(g => g.status === "membro").map(g => g.id) })),
  cEdit: d => { const c = structuredClone(byId(st.campaigns, d.id)); c.min ??= ""; c.max ??= ""; openCamp(c); },
  cCancel: () => { V.camp = null; V.err = ""; },
  cDup: d => { const c = structuredClone(byId(st.campaigns, d.id)); Object.assign(c, { id: U.uid(), name: c.name + " (cópia)", lastRun: null, lastSlot: null, cursor: 0 }); c.schedule.enabled = false; save({ campaigns: [...st.campaigns, c] }); toast("Campanha duplicada (agendamento desligado)"); },
  cDel: d => removeWith("campaigns", [d.id], "Campanha excluída"),
  cRun: async d => { const r = await chrome.runtime.sendMessage({ cmd: "run", id: d.id }); toast(r?.queued === false ? "Essa campanha já está na fila" : "Campanha em execução. Acompanhe pela barra do topo."); },
  cSched: (d, el) => {
    const c = byId(st.campaigns, d.id);
    if (el.checked && (!c.schedule?.times?.length || !c.schedule?.days?.length)) { const e = structuredClone(c); e.min ??= ""; e.max ??= ""; e.schedule.enabled = true; openCamp(e, 3); return toast("Escolha os dias e horários"); }
    save({ campaigns: st.campaigns.map(x => x.id === d.id ? { ...x, schedule: { ...x.schedule, enabled: el.checked } } : x) });
    toast(el.checked ? "Agendamento ligado" : "Agendamento desligado");
  },
  cStep: d => { const n = +d.n; for (let i = 1; i < n; i++) { const e = stepErr(V.camp, i); if (e) { V.step = i; V.err = e; return; } } V.step = n; V.err = ""; goTop(); },
  cNext: () => { const e = stepErr(V.camp, V.step); if (e) { V.err = e; return goTop(); } V.step++; V.err = ""; goTop(); },
  cBack: () => { V.step--; V.err = ""; goTop(); },
  cType: d => { if (V.camp.type !== d.t) { V.camp.type = d.t; V.camp.templateIds = []; V.err = ""; } },
  cMode: d => { V.camp.mode = d.m; },
  cTogG: d => { V.camp.groupIds = toggle(V.camp.groupIds, d.id); V.err = ""; },
  cTogT: d => { V.camp.templateIds = toggle(V.camp.templateIds, d.id); V.err = ""; },
  cAllT: () => { V.camp.templateIds = st.templates.filter(t => t.kind === "post").map(t => t.id); V.err = ""; },
  cNoneT: () => { V.camp.templateIds = []; },
  cAllG: () => { V.camp.groupIds = [...new Set([...V.camp.groupIds, ...campGroups().map(g => g.id)])]; V.err = ""; },
  cMembG: () => { V.camp.groupIds = st.groups.filter(g => g.status === "membro").map(g => g.id); V.err = ""; },
  cNoneG: () => { V.camp.groupIds = []; },
  cWhen: d => { const s = V.camp.schedule; s.enabled = d.w === "sched"; if (s.enabled && !s.times.length) s.times = ["09:00"]; V.err = ""; },
  cPreset: d => { const [, days, times] = PRESETS[+d.i]; Object.assign(V.camp.schedule, { days: [...days], times: [...times] }); V.err = ""; },
  cDay: d => { V.camp.schedule.days = toggle(V.camp.schedule.days, +d.d); },
  cAddTime: () => { const t = V.newTime || "09:00"; if (!V.camp.schedule.times.includes(t)) V.camp.schedule.times.push(t); V.err = ""; },
  cDelTime: d => { V.camp.schedule.times = V.camp.schedule.times.filter(x => x !== d.h); },
  cAdv: () => { V.adv = !V.adv; },
  cSave: async d => {
    const c = V.camp;
    for (let i = 1; i <= 3; i++) { const e = stepErr(c, i); if (e) { V.step = i; V.err = e; return goTop(); } }
    const tpl = c.templateIds.filter(id => byId(st.templates, id)), grp = c.groupIds.filter(id => byId(st.groups, id));
    const id = c.id || U.uid();
    const out = { ...c, id, name: c.name.trim() || autoName(c), groupIds: grp, templateIds: tpl, min: toNum(c.min), max: toNum(c.max), perGroup: Math.max(1, +c.perGroup || 5), n: Math.max(1, +c.n || 10) };
    if (!c.id) out.createdAt = Date.now();
    await save({ campaigns: c.id ? st.campaigns.map(x => x.id === id ? { ...x, ...out } : x) : [...st.campaigns, out] });
    V.camp = null; V.err = ""; goTop();
    if (d.run) { const r = await chrome.runtime.sendMessage({ cmd: "run", id }); toast(r?.queued === false ? "Campanha salva (já estava na fila)" : "Campanha salva e em execução"); }
    else toast(out.schedule.enabled ? `Agendada: ${sched(out)}` : "Campanha salva");
  },

  // grupos
  gAdd: () => {
    const items = parseLines(V.add), bad = V.add.split("\n").filter(l => l.trim()).length - items.length;
    if (!items.length) return toast("Nenhum link de grupo válido encontrado");
    const r = addGroups(items, "novo", "manual"); V.add = "";
    toast(`${r.added} adicionado(s)${r.dup ? `, ${r.dup} já existia(m)` : ""}${bad ? `, ${bad} link(s) inválido(s)` : ""}`);
  },
  gGoAdd: () => { V.tab = "groups"; V.gtab = "add"; V.camp = null; goTop(); },
  gSel: d => { V.sel = toggle(V.sel, d.id); },
  gTab: d => { V.gtab = d.t; V.gedit = null; V.more = 200; goTop(); },
  gSelAll: () => { V.sel = [...new Set([...V.sel, ...viewIds()])]; },
  gSelNone: () => { V.sel = []; },
  gQuick: d => { V.sel = st.groups.filter(g => joinable(g) && (d.k === "livre" ? g.privacy === "publico" : d.k === "restrito" ? g.privacy === "privado" : !g.privacy)).map(g => g.id); },
  gCampaign: () => { const ids = V.sel.filter(id => byId(st.groups, id)); openCamp(newCamp({ groupIds: ids })); },
  gJoin: async () => {
    const ids = V.sel.filter(id => joinable(byId(st.groups, id) || {}));
    if (!ids.length) return toast("Selecione grupos com situação Novo");
    const r = await chrome.runtime.sendMessage({ cmd: "adhoc", type: "join", ids });
    toast(r?.queued === false ? "Já existe uma execução desse tipo na fila" : `Entrando em ${n1(ids.length, "grupo", "grupos")}…`);
  },
  gCheck: async () => {
    const ids = V.sel.filter(id => byId(st.groups, id));
    if (!ids.length) return toast("Selecione grupos");
    const r = await chrome.runtime.sendMessage({ cmd: "adhoc", type: "check", ids });
    toast(r?.queued === false ? "Já existe uma execução desse tipo na fila" : `Verificando ${n1(ids.length, "grupo", "grupos")}…`);
  },
  gTag: d => { V.tag = V.tag === d.t ? "" : d.t; },
  gMore: () => { V.more += 200; },
  gOpen: d => chrome.tabs.create({ url: byId(st.groups, d.id).url }),
  gEdit: d => { const g = byId(st.groups, d.id); V.gedit = { id: g.id, name: g.name, tags: (g.tags || []).join(", "), status: g.status, privacy: g.privacy || "" }; },
  gEditCancel: () => { V.gedit = null; },
  gEditSave: () => { const e = V.gedit; save({ groups: st.groups.map(g => g.id === e.id ? { ...g, name: e.name.trim() || g.id, tags: normTags(e.tags), status: e.status, privacy: e.privacy } : g) }); V.gedit = null; },
  gDel: d => { V.sel = V.sel.filter(x => x !== d.id); removeWith("groups", [d.id], "Grupo excluído"); },
  gDelSel: () => { const ids = V.sel.slice(); V.sel = []; removeWith("groups", ids, `${n1(ids.length, "grupo excluído", "grupos excluídos")}`); },
  gBulkTag: () => { const t = V.bulkTag.trim(); if (!t) return toast("Digite a etiqueta"); save({ groups: st.groups.map(g => V.sel.includes(g.id) ? { ...g, tags: normTags([...(g.tags || []), t].join(",")) } : g) }); V.bulkTag = ""; toast("Etiqueta aplicada"); },
  gBulkStat: () => { if (!V.bulkStat) return; save({ groups: st.groups.map(g => V.sel.includes(g.id) ? { ...g, status: V.bulkStat } : g) }); V.bulkStat = ""; toast("Situação atualizada"); },
  gImport: () => $("#f-groups").click(),
  gExport: d => {
    const rows = (d.sel ? st.groups.filter(g => V.sel.includes(g.id)) : gFiltered());
    if (!rows.length) return toast("Nada para exportar");
    if (d.f === "json") download("grupos-fibral.json", JSON.stringify(rows, null, 2));
    else download("grupos-fibral.csv", U.toCsv(rows.map(g => ({ ...g, tags: (g.tags || []).join(";") })), ["name", "url", "tags", "status", "privacy", "origin", "posts"]), "text/csv");
  },
  xSrc: d => { V.ext.src = d.s; },
  xPriv: d => { V.ext.priv = d.p; },
  xJoined: () => { V.tab = "groups"; V.gtab = "search"; V.ext.src = "joined"; V.camp = null; goTop(); extract("joined"); },
  xRun: async () => {
    if (V.ext.src === "search" && !V.ext.query.trim()) return toast("Digite uma palavra-chave");
    let tabId = null;
    if (V.ext.src === "page" && !(tabId = await activeFbTab())) return toast("Abra uma página de grupos do Facebook nesta aba");
    extract(V.ext.src, V.ext.query.trim(), tabId, V.ext.priv);
  },
  xSel: d => { V.xsel = toggle(V.xsel, d.id); },
  xAll: () => { const f = x => V.xpriv === "" || (V.xpriv === "?" ? !x.privacy : x.privacy === V.xpriv); V.xsel = st.extracted.filter(x => f(x) && !byId(st.groups, x.id)).map(x => x.id); },
  xNone: () => { V.xsel = []; },
  xClear: () => { V.xsel = []; save({ extracted: [] }); },
  xAdd: () => { const src = st.extractedSrc, origin = src === "search" ? `busca: ${st.extractedQuery}` : src === "joined" ? "meus grupos" : "página";
    const r = addGroups(st.extracted.filter(x => V.xsel.includes(x.id)), src === "joined" ? "membro" : "novo", origin); V.xsel = []; V.gtab = "list"; goTop(); toast(`${n1(r.added, "grupo adicionado", "grupos adicionados")}`); },

  // modelos
  tKind: d => { V.tplKind = d.k; },
  tNew: () => { V.tpl = { kind: V.tplKind, name: "", text: "", image: null, link: "/", custom: "" }; V.err = ""; V.prev = ""; V.pick = false; caret = null; goTop(); },
  tEdit: d => { const t = structuredClone(byId(st.templates, d.id)); t.link ||= "/"; t.custom = ""; if (!SEED.paginas.some(([p]) => p === t.link)) { t.custom = t.link; t.link = "custom"; } V.tpl = t; V.err = ""; V.pick = false; caret = null; V.prev = preview(t); goTop(); },
  tCancel: () => { V.tpl = null; V.pick = false; V.err = ""; },
  tUse: d => openCamp(newCamp({ templateIds: [d.id], groupIds: st.groups.filter(g => g.status === "membro").map(g => g.id) }), st.groups.length ? 2 : 1),
  tDup: d => { const t = structuredClone(byId(st.templates, d.id)); Object.assign(t, { id: U.uid(), name: t.name + " (cópia)", ready: false }); save({ templates: [...st.templates, t] }); toast("Modelo duplicado"); },
  tDel: d => removeWith("templates", [d.id], "Modelo excluído"),
  tSeed: () => { const have = new Set(st.templates.map(t => t.id)), add = SEED.templates.filter(t => !have.has(t.id)); if (!add.length) return toast("Os modelos prontos já estão na lista"); save({ templates: [...st.templates, ...add] }); toast(`${n1(add.length, "modelo pronto restaurado", "modelos prontos restaurados")}`); },
  tVar: d => { const ta = $("#b-tpl-text"), [s, e] = caret || [ta.value.length, ta.value.length], ins = (s && !/\s$/.test(ta.value.slice(0, s)) ? " " : "") + `{${d.v}}`; V.tpl.text = ta.value.slice(0, s) + ins + ta.value.slice(e); caret = [s + ins.length, s + ins.length]; V.prev = preview(V.tpl); focusNext = { id: "b-tpl-text", pos: s + ins.length }; },
  tPickOpen: () => { V.pick = true; goTop(); },
  tPickNo: () => { V.pick = false; },
  tPick: d => { V.tpl.image = d.src; V.pick = false; },
  tImg: () => $("#f-img").click(),
  tImgDel: () => { V.tpl.image = null; V.pick = false; },
  tPrev: () => { V.prev = preview(V.tpl); },
  tCopy: async () => { try { await navigator.clipboard.writeText(V.prev || preview(V.tpl)); toast("Texto copiado"); } catch { toast("Não foi possível copiar"); } },
  tSave: () => {
    const { custom, ...t } = V.tpl;
    if (!t.name.trim()) { V.err = "Dê um nome ao modelo."; return goTop(); }
    if (!t.text.trim()) { V.err = "Escreva o texto do modelo."; return goTop(); }
    const out = { ...t, name: t.name.trim(), link: tplLink(V.tpl) };
    if (t.id) save({ templates: st.templates.map(x => x.id === t.id ? out : x) });
    else save({ templates: [...st.templates, { ...out, id: U.uid() }] });
    V.tpl = null; V.err = ""; toast("Modelo salvo");
  },

  // registro de erros
  eView: () => { V.tab = "err"; V.eopen = null; save({ errorsSeen: Date.now() }); goTop(); },
  eOpen: d => { V.eopen = V.eopen === d.k ? null : d.k; },
  eExport: () => download(`fibral-erros-${U.ymd()}.json`, JSON.stringify(relatorio(), null, 2)),
  eCopy: async () => { try { await navigator.clipboard.writeText(JSON.stringify(relatorio(), null, 2)); toast("Relatório copiado"); } catch { toast("Não foi possível copiar"); } },
  eClear: () => { const prev = st.errors; save({ errors: [] }); toast("Registro de erros limpo", () => save({ errors: prev })); },

  // histórico / ajustes
  hClear: () => { const prev = st.log; save({ log: [] }); toast("Histórico limpo", () => save({ log: prev })); },
  hExport: () => download("historico-fibral.csv", U.toCsv(st.log.map(e => ({ ...e, ts: new Date(e.ts).toISOString() })), ["ts", "level", "camp", "msg"]), "text/csv"),
  backup: () => download(`fibral-grupos-backup-${U.ymd()}.json`, JSON.stringify({ _assinatura: U.SIGN.por, _produto: U.SIGN.produto, groups: st.groups, templates: st.templates, campaigns: st.campaigns, settings: st.settings }, null, 2)),
  restore: () => $("#f-restore").click(),
  resetAsk: () => { V.resetAsk = true; },
  resetNo: () => { V.resetAsk = false; },
  reset: async () => {
    await S.clear();
    await S.set({ templates: SEED.templates, settings: { empresa: { ...U.EMPRESA } }, seedV: SEED.versao });
    Object.assign(st, { groups: [], campaigns: [], log: [], counter: {}, run: null, extracted: [], extractedPriv: "", update: null, updatedTo: null, errors: [] });
    V.resetAsk = false; V.sel = []; toast("Dados apagados. Os modelos prontos foram mantidos.");
  },
};

document.addEventListener("click", async e => {
  const el = e.target.closest("[data-a]");
  if (!el || el.tagName === "SELECT" || el.disabled) return;
  try { await ACT[el.dataset.a]?.(el.dataset, el); }
  catch (err) { logErr("painel", err.message, { acao: el.dataset.a, tela: V.tab }, err.stack); toast("Algo deu errado. O erro foi registrado em Ajustes › Registro de erros."); }
  render();
});
document.addEventListener("input", e => {
  const t = e.target;
  if (!t.dataset.b) return;
  setPath(t.dataset.b, t.type === "checkbox" ? t.checked : t.value);
  if (!t.dataset.nr) render();
});
document.addEventListener("focusout", e => { if (e.target.id === "b-tpl-text") caret = [e.target.selectionStart, e.target.selectionEnd]; });
document.addEventListener("change", e => {
  const t = e.target;
  if (/^tpl\.(text|custom|link)$/.test(t.dataset.b || "")) { V.prev = preview(V.tpl); render(); } // prévia acompanha o texto
  if (t.dataset.b && t.type === "checkbox") render();        // alternadores que mudam o formulário
  if (t.dataset.actChange) { ACT[t.dataset.actChange](); render(); }
  if (t.dataset.s) {                                          // ajustes numéricos: salva na hora
    const s = structuredClone(cfg()); const k = t.dataset.s.split("."); const last = k.pop();
    k.reduce((o, p) => o[p], s)[last] = Math.max(1, +t.value || 1);
    if (s.min > s.max) s.max = s.min;
    save({ settings: s });
  }
  if (t.dataset.e) {                                          // dados da empresa: salva na hora
    const s = structuredClone(cfg()), k = t.dataset.e;
    s.empresa[k] = t.type === "checkbox" ? t.checked : k === "whatsapp" ? t.value.replace(/\D/g, "") : t.value.trim();
    if (k === "site" && s.empresa.site && !/^https?:\/\//i.test(s.empresa.site)) s.empresa.site = "https://" + s.empresa.site;
    save({ settings: s }); toast("Dados da empresa salvos");
  }
});

$("#f-groups").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  const items = importText(await f.text());
  if (!items.length) return toast("Nenhum grupo válido no arquivo");
  const r = addGroups(items, "novo", "importado"); toast(`${r.added} importado(s)${r.dup ? `, ${r.dup} já existia(m)` : ""}`); render();
};
$("#f-restore").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (!Array.isArray(j.groups) || !Array.isArray(j.campaigns)) throw 0;
    const prev = { groups: st.groups, templates: st.templates, campaigns: st.campaigns, settings: st.settings };
    save({ groups: j.groups, templates: j.templates || [], campaigns: j.campaigns, settings: j.settings || {} });
    toast("Backup restaurado", () => save(prev));
  } catch { toast("Arquivo de backup inválido"); }
};
$("#f-img").onchange = e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f || !V.tpl) return;
  if (f.size > 8e6) return toast("Imagem acima de 8 MB");
  const r = new FileReader(); r.onload = () => { V.tpl.image = r.result; V.pick = false; render(); }; r.readAsDataURL(f);
};

// ================= sincronização de estado
S.get(null).then(d => { Object.assign(st, d); render(); });
UPD.kv("pasta").then(d => { V.pasta = d?.name || ""; render(); }, () => {});
chrome.storage.onChanged.addListener(ch => {
  for (const k in ch) st[k] = ch[k].newValue ?? (Array.isArray(st[k]) ? [] : k === "run" ? null : typeof st[k] === "string" ? "" : {});
  render();
});
setInterval(() => { if (!st.run && V.tab === "home") render(); }, 60000); // mantém "há X min" e contagens em dia

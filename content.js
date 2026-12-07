/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Ações dentro do facebook.com, comandadas pelo background.js. Os seletores usam aria-label/texto (pt+en);
// o Facebook muda isso de tempos em tempos: quando uma ação começar a falhar, ajuste as expressões abaixo.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => (a + Math.random() * (b - a)) * 1000;
const label = b => (b.getAttribute("aria-label") || b.textContent || "").trim();
const btn = (root, re) => [...root.querySelectorAll('[role="button"]')].find(b => re.test(label(b)));
const dialog = () => [...document.querySelectorAll('[role="dialog"]')].pop();
// digita preservando parágrafos: uma linha por vez, com quebra de parágrafo de verdade entre elas (o editor do Facebook
// descarta "\n" quando o texto entra de uma vez). Se as quebras não aparecerem, refaz colando o texto.
const lines = t => String(t).replace(/\r/g, "").split("\n");
const breaks = box => box.querySelectorAll("p, div, br").length;
async function typeText(box, text) {
  const ls = lines(text), want = ls.length - 1;
  box.focus();
  for (let i = 0; i < ls.length; i++) {
    if (i) { document.execCommand("insertParagraph"); await sleep(40); }
    if (ls[i]) { document.execCommand("insertText", false, ls[i]); await sleep(40); }
  }
  await sleep(300);
  if (want && breaks(box) < want) { // plano B: selecionar tudo e colar
    box.focus(); document.execCommand("selectAll"); document.execCommand("delete"); await sleep(200);
    const dt = new DataTransfer(); dt.setData("text/plain", text);
    box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    await sleep(500);
  }
  const flat = s => String(s).replace(/\s+/g, ""), got = flat(box.innerText || box.textContent);
  return { ok: got.includes(flat(ls.filter(Boolean).pop() || "")) && got.startsWith(flat(ls.find(Boolean) || "").slice(0, 20)), quebras: breaks(box), esperado: want };
}
const RESERVED = ["feed", "joins", "discover", "search", "create", "category", "notifications", "your_groups", "browse"];
const JOIN_RE = /^(participar( do grupo)?|join( group)?)$/i;
const COMPOSE_RE = /^(escreva algo|write something|no que você está pensando|what's on your mind|criar publicação|create (a )?(public )?post)/i;
const PUBLISH_RE = /^(publicar|postar|post)$/i;
const NEXT_RE = /^(avançar|próximo|next)$/i;
const COMPOSE_BOX_RE = /escreva|publica|crie|pensando|write|post|mind/i;
const PRIVACY = t => /grupo p[úu]blico|public group/i.test(t) ? "publico" : /grupo privado|private group/i.test(t) ? "privado" : "";
const pagePrivacy = () => PRIVACY((document.querySelector('[role="main"]') || document.body).innerText.slice(0, 4000));
// nos cartões da busca o Facebook escreve só "Público · 12 mil membros" / "Privado · …"
const CARD_PRIVACY = t => PRIVACY(t) || (/(^|[\s·])(p[úu]blico|public)(?=[\s·]|$)/i.test(t) ? "publico" : /(^|[\s·])(privado|private)(?=[\s·]|$)/i.test(t) ? "privado" : "");
// privacidade de um cartão de resultado: sobe a partir do link até o texto mencionar (para antes de pegar a lista toda)
const cardPrivacy = a => {
  for (let el = a.parentElement, i = 0; el && i < 7; el = el.parentElement, i++) {
    const t = el.innerText || "";
    if (t.length > 600) break;
    const p = CARD_PRIVACY(t); if (p) return p;
  }
  return "";
};
let aborted = false;

const waitFor = async (fn, ms = 10000) => {
  for (let t = 0; t < ms && !aborted; t += 300) { const v = fn(); if (v) return v; await sleep(300); }
};

async function engage({ comments, doLike, doComment, count, min, max }) {
  const done = new WeakSet();
  let n = 0, idle = 0;
  while (n < count && !aborted && idle < 8) {
    const post = [...document.querySelectorAll('[role="article"]')].find(p => !done.has(p) && !p.parentElement.closest('[role="article"]'));
    if (!post) { window.scrollBy(0, 800); await sleep(2500); idle++; continue; }
    idle = 0; done.add(post);
    post.scrollIntoView({ block: "center" });
    await sleep(1000);
    if (doLike) btn(post, /^(curtir|like)$/i)?.click();
    if (doComment && comments.length) {
      btn(post, /^(comentar|comment)$/i)?.click();
      await sleep(1200);
      const box = post.querySelector('[role="textbox"][contenteditable="true"]');
      if (box) {
        await typeText(box, comments[Math.random() * comments.length | 0].replace(/\s*\n+\s*/g, " ")); // comentário é uma linha só: Enter envia
        await sleep(600);
        box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
      }
    }
    n++;
    if (n < count) await sleep(rand(Math.min(min, 8), Math.min(max, 20))); // pausa curta entre posts do mesmo grupo
  }
  return n ? { ok: 1, done: n } : { err: aborted ? "interrompido" : "nenhum post encontrado" };
}

// clique completo (ponteiro + mouse): alguns botões do Facebook ignoram o .click() simples
const press = el => {
  el.scrollIntoView({ block: "center" });
  const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, view: window, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0 };
  for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) el.dispatchEvent(new (t.startsWith("pointer") ? PointerEvent : MouseEvent)(t, o));
};
// janela de publicação = o [role=dialog] que tem campo de texto editável. A página costuma ter outras janelas abertas
// ao mesmo tempo (aviso de PIN do Messenger, notificações), então não dá para pegar "a primeira" nem "a última".
const composer = () => {
  const found = [...document.querySelectorAll('[role="dialog"]')].map(dlg => ({ dlg, box: dlg.querySelector('[role="textbox"][contenteditable="true"]') })).filter(c => c.box);
  return found.find(c => btn(c.dlg, PUBLISH_RE) || btn(c.dlg, NEXT_RE)) || found.find(c => COMPOSE_BOX_RE.test(c.box.getAttribute("aria-label") || c.box.getAttribute("aria-placeholder") || "")) || found.pop() || null;
};

async function post({ text, image }) {
  const open = await waitFor(() => btn(document, COMPOSE_RE), 6000);
  if (!open) return btn(document, JOIN_RE)
    ? { err: "você ainda não participa deste grupo (use Grupos › Entrar)", code: "notMember", privacy: pagePrivacy() }
    : { err: "campo de publicação não encontrado (grupo fechado para posts ou aguardando aprovação?)", code: "noComposeButton" };
  open.click();
  let c = await waitFor(composer, 5000);
  if (!c) { press(btn(document, COMPOSE_RE) || open); c = await waitFor(composer, 8000); } // segunda tentativa com o clique completo
  if (!c) return { err: "a janela de publicação não abriu", code: "composerNotOpen" };
  await sleep(800);
  c.box.click();
  const typed = await typeText(c.box, text);
  if (!(c.box.textContent || "").trim()) return { err: "o texto não entrou no campo de publicação", code: "textNotTyped" };
  if (!typed.ok) return { err: "o texto entrou incompleto no campo de publicação", code: "textIncomplete", texto: typed };
  if (image) {
    const find = () => c.dlg.querySelector('input[type="file"][accept*="image"]') || document.querySelector('[role="dialog"] input[type="file"][accept*="image"]');
    if (!find()) btn(c.dlg, /foto|photo/i)?.click();
    const input = await waitFor(find);
    if (!input) return { err: "campo de imagem não encontrado", code: "noImageInput" };
    const blob = await (await fetch(image)).blob();
    const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
    const dt = new DataTransfer(); dt.items.add(new File([blob], `mf-fibral.${ext}`, { type: blob.type }));
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(4000);
  }
  // o botão só fica clicável quando o texto/imagem terminam de carregar; alguns grupos têm uma etapa "Avançar" antes
  const ready = re => { const d = composer()?.dlg || c.dlg, b = btn(d, re); return b && b.getAttribute("aria-disabled") !== "true" ? b : null; };
  let publish = await waitFor(() => ready(PUBLISH_RE) || ready(NEXT_RE), 20000);
  if (publish && NEXT_RE.test(label(publish))) { publish.click(); await sleep(1500); publish = await waitFor(() => ready(PUBLISH_RE), 15000); }
  if (!publish) return { err: "botão Publicar não ficou disponível", code: "noPublishButton" };
  publish.click();
  return await waitFor(() => !c.box.isConnected && !composer(), 25000) ? { ok: 1 } : { err: "a publicação não foi confirmada (a janela continuou aberta)", code: "notConfirmed" };
}

async function join() {
  const privacy = pagePrivacy();
  const b = btn(document, JOIN_RE);
  if (!b) return { err: "botão Participar não encontrado (já é membro?)", privacy };
  b.click(); await sleep(2000);
  return document.querySelector('[role="dialog"]') ? { err: "o grupo pede perguntas/aprovação, responda manualmente", code: "approval", privacy } : { ok: 1, privacy };
}

// lê o tipo de acesso (público = entrada livre, privado = restrito) e se já somos membros do grupo aberto
async function check() {
  await sleep(1500);
  const member = !btn(document, JOIN_RE) && !!btn(document, /^(participando|joined|convidar|invite)/i);
  const privacy = pagePrivacy();
  return privacy || member ? { ok: 1, privacy, member } : { err: "não foi possível identificar o tipo do grupo" };
}

async function invite({ n }) {
  btn(document, /^(convidar|invite)/i)?.click();
  if (!await waitFor(dialog)) return { err: "a janela de convite não abriu" };
  await sleep(2000);
  const boxes = [...dialog().querySelectorAll('[role="checkbox"]')].filter(c => c.getAttribute("aria-checked") !== "true").slice(0, n);
  boxes.forEach(c => c.click());
  await sleep(800);
  const s = btn(dialog(), /enviar convites?|send invites?/i);
  if (!boxes.length || !s) return { err: "nenhum amigo selecionável / botão de envio não encontrado" };
  s.click(); await sleep(2000);
  return { ok: 1 };
}

// coleta todo link de grupo da página (resultados de busca, "seus grupos" ou qualquer página), rolando para carregar mais
// priv ("publico" | "privado" | "") = tipo de acesso pedido antes da busca: só devolve grupos desse tipo
async function extract({ priv = "" } = {}) {
  const filtered = /[?&]filters=/.test(location.search); // a própria busca do Facebook já veio filtrada
  const match = g => !priv || g.privacy === priv || (!g.privacy && priv === "publico" && filtered);
  const seen = new Map();
  const here = location.pathname.match(/^\/groups\/([^/]+)/);
  if (here && !RESERVED.includes(here[1].toLowerCase()))
    seen.set(here[1].toLowerCase(), { id: here[1].toLowerCase(), url: `https://www.facebook.com/groups/${here[1]}/`,
      name: document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*\|\s*Facebook$/i, ""), privacy: pagePrivacy() });
  let same = 0;
  const hits = () => [...seen.values()].filter(match).length;
  // para quando 3 rolagens seguidas não trazem grupo novo; com filtro rola mais, porque parte dos resultados é descartada
  for (let i = 0; i < (priv ? 45 : 30) && same < 3 && hits() < 150 && !aborted; i++) {
    const before = seen.size;
    document.querySelectorAll('a[href*="/groups/"]').forEach(a => {
      const m = new URL(a.href).pathname.match(/^\/groups\/([^/]+)/);
      if (!m || RESERVED.includes(m[1].toLowerCase())) return;
      const id = m[1].toLowerCase(), name = a.textContent.trim();
      if (!seen.has(id)) seen.set(id, { id, url: `https://www.facebook.com/groups/${m[1]}/`, name, privacy: "" });
      const g = seen.get(id);
      if (!g.name && name) g.name = name;
      if (!g.privacy) g.privacy = cardPrivacy(a);
    });
    same = seen.size === before ? same + 1 : 0;
    window.scrollBy(0, 1500); await sleep(1500);
  }
  const all = [...seen.values()];
  return { found: all.filter(match).map(g => ({ ...g, privacy: g.privacy || (priv === "publico" && filtered ? "publico" : ""), name: g.name || g.id })), scanned: all.length };
}

// retrato da página no momento da falha: é o que permite corrigir os seletores quando o Facebook muda a tela
const diag = () => {
  try {
    const rotulos = [...new Set([...document.querySelectorAll('[role="button"]')].map(b => label(b).replace(/\s+/g, " ").slice(0, 40)).filter(Boolean))].slice(0, 40);
    const nomes = root => [...new Set([...root.querySelectorAll('[role="button"]')].map(b => label(b).replace(/\s+/g, " ").slice(0, 40)).filter(Boolean))];
    const janelas = [...document.querySelectorAll('[role="dialog"]')].map(d => ({ nome: (d.getAttribute("aria-label") || "").slice(0, 60), campoTexto: !!d.querySelector('[role="textbox"][contenteditable="true"]'), rotuloCampo: (d.querySelector('[role="textbox"]')?.getAttribute("aria-label") || d.querySelector('[role="textbox"]')?.getAttribute("aria-placeholder") || "").slice(0, 60), arquivo: !!d.querySelector('input[type="file"]'), botoes: nomes(d).slice(0, 30) }));
    const main = document.querySelector('[role="main"]');
    return { url: location.href.slice(0, 200), idioma: document.documentElement.lang || "", titulo: document.title.slice(0, 80), janelas, posts: document.querySelectorAll('[role="article"]').length, botoes: (main ? nomes(main) : rotulos).slice(0, 40) };
  } catch { return null; }
};
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.cmd === "abort") { aborted = true; reply({}); return; }
  aborted = false;
  const fn = { engage, post, join, invite, extract, check }[m.cmd];
  if (fn) fn(m).then(r => reply(r?.err ? { ...r, diag: diag() } : r), e => reply({ err: e.message, code: "exception", stack: e.stack, diag: diag() }));
  return true;
});

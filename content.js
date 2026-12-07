/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Ações dentro do facebook.com, comandadas pelo background.js. Os seletores usam aria-label/texto (pt+en);
// o Facebook muda isso de tempos em tempos: quando uma ação começar a falhar, ajuste as expressões abaixo.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => (a + Math.random() * (b - a)) * 1000;
const label = b => (b.getAttribute("aria-label") || b.textContent || "").trim();
const btn = (root, re) => [...root.querySelectorAll('[role="button"]')].find(b => re.test(label(b)));
const dialog = () => [...document.querySelectorAll('[role="dialog"]')].pop();
const typeInto = (box, text) => { box.focus(); document.execCommand("insertText", false, text); };
const RESERVED = ["feed", "joins", "discover", "search", "create", "category", "notifications", "your_groups", "browse"];
const JOIN_RE = /^(participar( do grupo)?|join( group)?)$/i;
const COMPOSE_RE = /^(escreva algo|write something|no que você está pensando|what's on your mind|criar publicação|create (a )?(public )?post)/i;
const PUBLISH_RE = /^(publicar|postar|post)$/i;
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
        typeInto(box, comments[Math.random() * comments.length | 0]);
        await sleep(600);
        box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
      }
    }
    n++;
    if (n < count) await sleep(rand(Math.min(min, 8), Math.min(max, 20))); // pausa curta entre posts do mesmo grupo
  }
  return n ? { ok: 1, done: n } : { err: aborted ? "interrompido" : "nenhum post encontrado" };
}

async function post({ text, image }) {
  const open = await waitFor(() => btn(document, COMPOSE_RE), 6000);
  if (!open) return btn(document, JOIN_RE)
    ? { err: "você ainda não participa deste grupo (use Grupos › Entrar)", code: "notMember", privacy: pagePrivacy() }
    : { err: "campo de publicação não encontrado (grupo fechado para posts ou aguardando aprovação?)" };
  open.click();
  const box = await waitFor(() => dialog()?.querySelector('[role="textbox"][contenteditable="true"]'));
  if (!box) return { err: "a janela de publicação não abriu" };
  await sleep(600);
  typeInto(box, text);
  if (image) {
    const find = () => dialog()?.querySelector('input[type="file"][accept*="image"]');
    if (!find()) btn(dialog(), /foto|photo/i)?.click();
    const input = await waitFor(find);
    if (!input) return { err: "campo de imagem não encontrado" };
    const blob = await (await fetch(image)).blob();
    const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
    const dt = new DataTransfer(); dt.items.add(new File([blob], `mf-fibral.${ext}`, { type: blob.type }));
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(4000);
  }
  // o botão só fica clicável quando o texto/imagem terminam de carregar
  const publish = await waitFor(() => { const b = btn(dialog() || document, PUBLISH_RE); return b && b.getAttribute("aria-disabled") !== "true" ? b : null; }, 20000);
  if (!publish) return { err: "botão Publicar não ficou disponível" };
  publish.click();
  return await waitFor(() => !document.querySelector('[role="dialog"] [role="textbox"][contenteditable="true"]'), 25000) ? { ok: 1 } : { err: "a publicação não foi confirmada" };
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
    return { url: location.href.slice(0, 200), idioma: document.documentElement.lang || "", titulo: document.title.slice(0, 80), janela: !!document.querySelector('[role="dialog"]'), posts: document.querySelectorAll('[role="article"]').length, botoes: rotulos };
  } catch { return null; }
};
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.cmd === "abort") { aborted = true; reply({}); return; }
  aborted = false;
  const fn = { engage, post, join, invite, extract, check }[m.cmd];
  if (fn) fn(m).then(r => reply(r?.err ? { ...r, diag: diag() } : r), e => reply({ err: e.message, code: "exception", stack: e.stack, diag: diag() }));
  return true;
});

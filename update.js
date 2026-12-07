/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Atualização pelo GitHub. Carregado por background.js (verificação periódica) e panel.js (botão Atualizar).
// O repositório publica atualizacao.json (versão, novidades, lista de arquivos com sha256) gerado por ferramentas/publicar.mjs.
// Uma extensão carregada "sem compactação" não se atualiza sozinha, então o painel grava os arquivos novos na própria
// pasta da extensão (File System Access: a pessoa escolhe a pasta uma vez) e recarrega com chrome.runtime.reload().
const UPD = {
  raw: (ref, path) => `${U.REPO.base || `https://raw.githubusercontent.com/${U.REPO.dono}/${U.REPO.nome}`}/${ref}/${path.split("/").map(encodeURIComponent).join("/")}`,
  cmp(a, b) { // >0 se a é mais nova que b
    const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
    return 0;
  },
  async info() {
    const r = await fetch(`${UPD.raw(U.REPO.ramo, "atualizacao.json")}?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(`não foi possível consultar as atualizações (GitHub respondeu ${r.status})`);
    return r.json();
  },
  // consulta o GitHub e guarda em storage.update a versão nova (ou null); acende o aviso no ícone
  async check() {
    const i = await UPD.info(), cur = chrome.runtime.getManifest().version;
    const update = UPD.cmp(i.versao, cur) > 0 ? { versao: i.versao, ref: i.ref, novidades: i.novidades || [], data: i.data || "" } : null;
    await chrome.storage.local.set({ update, updateChecked: Date.now() });
    UPD.badge(update);
    return update;
  },
  badge(update) {
    chrome.action.setBadgeText({ text: update ? "1" : "" });
    if (update) { chrome.action.setBadgeBackgroundColor({ color: "#F5A400" }); chrome.action.setTitle({ title: `Nova versão ${update.versao} disponível` }); }
  },

  // ---- daqui para baixo só roda no painel (precisa de clique do usuário)
  db: () => new Promise((res, rej) => { const r = indexedDB.open("fibral-atualizacao", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }),
  async kv(key, val) {
    const db = await UPD.db();
    return new Promise((res, rej) => { const os = db.transaction("kv", val === undefined ? "readonly" : "readwrite").objectStore("kv"); const q = val === undefined ? os.get(key) : os.put(val, key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  },
  // pasta da extensão com permissão de escrita. ask: pode abrir o seletor/pedir permissão. force: escolher de novo.
  async folder(ask, force) {
    let dir = force ? null : await UPD.kv("pasta").catch(() => null);
    if (dir) {
      let p = await dir.queryPermission({ mode: "readwrite" });
      if (p !== "granted" && ask) p = await dir.requestPermission({ mode: "readwrite" });
      if (p === "granted") return dir;
    }
    if (!ask) return null;
    dir = await showDirectoryPicker({ id: "fibral-extensao", mode: "readwrite" });
    let m = null;
    try { m = JSON.parse(await (await (await dir.getFileHandle("manifest.json")).getFile()).text()); } catch {}
    const me = chrome.runtime.getManifest();
    if (!m || m.name !== me.name || m.version !== me.version)
      throw new Error("Essa não é a pasta desta extensão. Escolha a mesma pasta que foi carregada em chrome://extensions (a que tem o arquivo manifest.json).");
    await UPD.kv("pasta", dir);
    return dir;
  },
  sha: async buf => [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map(b => b.toString(16).padStart(2, "0")).join(""),
  // baixa o que mudou, confere o sha256 de tudo e só então grava; manifest.json por último. Devolve quantos arquivos gravou.
  async apply(info, dir, step = () => {}) {
    const novos = [];
    for (const [i, f] of info.arquivos.entries()) {
      step(`Conferindo arquivos (${i + 1} de ${info.arquivos.length})…`);
      let local = "";
      try { const r = await fetch(chrome.runtime.getURL(f.caminho), { cache: "no-store" }); if (r.ok) local = await UPD.sha(await r.arrayBuffer()); } catch {}
      if (local === f.sha256) continue;
      const r = await fetch(UPD.raw(info.ref, f.caminho), { cache: "no-store" });
      if (!r.ok) throw new Error(`não foi possível baixar ${f.caminho} (${r.status})`);
      const buf = await r.arrayBuffer();
      if (await UPD.sha(buf) !== f.sha256) throw new Error(`o arquivo ${f.caminho} chegou diferente do publicado. Tente de novo em alguns minutos.`);
      novos.push([f.caminho, buf]);
    }
    novos.sort((a, b) => (a[0] === "manifest.json") - (b[0] === "manifest.json"));
    for (const [i, [caminho, buf]] of novos.entries()) {
      step(`Gravando (${i + 1} de ${novos.length})…`);
      const partes = caminho.split("/"), nome = partes.pop();
      let d = dir;
      for (const p of partes) d = await d.getDirectoryHandle(p, { create: true });
      const w = await (await d.getFileHandle(nome, { create: true })).createWritable();
      await w.write(buf); await w.close();
    }
    return novos.length;
  },
};

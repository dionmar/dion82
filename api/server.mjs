// Chat da viagem: responde perguntas usando o conteúdo do site (index.html) como base.
import http from "node:http";
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";

const SITE = process.env.SITE_HTML || "/site/index.html";
const DOCS = process.env.SITE_DOCS || "/site/docs";
const BASE = "https://dion82.com";
const KEY = (process.env.ANTHROPIC_API_KEY || "").trim();
const hasKey = KEY.length > 40;
// Chaves clássicas (sk-ant-api...) vão no x-api-key; chaves de usuário (sk-ant-usr...) como token Bearer.
const mk = bearer => bearer ? new Anthropic({ apiKey: null, authToken: KEY }) : new Anthropic({ apiKey: KEY, authToken: null });
let useBearer = !KEY.startsWith("sk-ant-api");
let client = hasKey ? mk(useBearer) : null;

let cache = { mtime: 0, text: "" };
function siteText() {
  const st = fs.statSync(SITE);
  if (st.mtimeMs === cache.mtime) return cache.text;
  let h = fs.readFileSync(SITE, "utf8");
  h = h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, " ");
  h = h.replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, u, t) => {
    const url = u.startsWith("http") ? u : `${BASE}/${u.replace(/^\//, "")}`;
    return ` [${t.replace(/<[^>]+>/g, "").trim()}](${url}) `;
  });
  h = h.replace(/<main class="wrap" id="tab-([a-z]+)"/g, "\n\n### ABA $1 ($BASE/#$1)\n<x");
  h = h.replace(/\$BASE/g, BASE);
  h = h.replace(/<(h2|h3)[^>]*>/gi, "\n## ").replace(/<(div class="day"|label|li|tr|p)[^>]*>/gi, "\n");
  h = h.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n");
  let docs = "";
  try { docs = fs.readdirSync(DOCS).filter(f => f.endsWith(".pdf")).map(f => `- ${BASE}/docs/${f}`).join("\n"); } catch {}
  cache = { mtime: st.mtimeMs, text: h.trim() + "\n\n### ARQUIVOS (PDFs)\n" + docs };
  return cache.text;
}

// ===== Lista colaborativa "O que fazer" =====
const TODO = process.env.TODO_FILE || "/data/todo.json";
let todos = [];
try { todos = JSON.parse(fs.readFileSync(TODO, "utf8")); } catch {}
const saveTodos = () => { try { fs.writeFileSync(TODO + ".tmp", JSON.stringify(todos)); fs.renameSync(TODO + ".tmp", TODO); } catch (e) { console.error("todo save", e.message); } };
// ===== Checklist de mala compartilhado =====
const PACK = process.env.PACK_FILE || "/data/pack.json";
let pack = {};
try { pack = JSON.parse(fs.readFileSync(PACK, "utf8")); } catch {}
const savePack = () => { try { fs.writeFileSync(PACK + ".tmp", JSON.stringify(pack)); fs.renameSync(PACK + ".tmp", PACK); } catch (e) { console.error("pack save", e.message); } };
// ===== Divisão de gastos =====
const VAULT = process.env.VAULT_DIR || "/data/vault";
const GASTO = process.env.GASTO_FILE || "/data/gastos.json";
let gastos = [];
try { gastos = JSON.parse(fs.readFileSync(GASTO, "utf8")); } catch {}
const saveGastos = () => { try { fs.writeFileSync(GASTO + ".tmp", JSON.stringify(gastos)); fs.renameSync(GASTO + ".tmp", GASTO); } catch (e) { console.error("gasto save", e.message); } };
const CURS = ["EUR", "PLN", "HUF", "CZK", "BRL"], GCATS = ["comida", "hospedagem", "transporte", "passeio", "compras", "outro"];
function cleanGasto(b, old = {}) {
  const g = { ...old }, num = (v, mx) => { v = Number(v); return isFinite(v) && v >= 0 && v <= mx ? Math.round(v * 100) / 100 : null; };
  if (b.desc !== undefined) g.desc = String(b.desc || "").trim().slice(0, 100);
  if (b.amount !== undefined) g.amount = num(b.amount, 1e8);
  if (b.brl !== undefined) g.brl = num(b.brl, 1e7);
  if (b.cur !== undefined) g.cur = CURS.includes(b.cur) ? b.cur : "EUR";
  if (b.cat !== undefined) g.cat = GCATS.includes(b.cat) ? b.cat : "outro";
  if (b.paid !== undefined) g.paid = b.paid === "Paula" ? "Paula" : "Dion";
  if (b.split !== undefined) g.split = ["meio", "pagador", "outro"].includes(b.split) ? b.split : "meio";
  if (b.day !== undefined) g.day = /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : new Date().toISOString().slice(0, 10);
  return g;
}
function gastoText() {
  if (!gastos.length) return "";
  return "\n\n### ABA gastos (divisão de gastos)\n" + gastos.map(g => `- ${g.day} ${g.desc}: ${g.amount} ${g.cur} (R$ ${g.brl}) · ${g.cat} · pago por ${g.paid} · ${g.split}`).join("\n");
}
const COUNTRIES = ["de", "at", "pl", "sk", "hu", "cz"];
const CATS = ["passeio", "restaurante", "lugar", "compras", "outro"];
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
function cleanTodo(b, old = {}) {
  const t = { ...old };
  if (b.country !== undefined) t.country = COUNTRIES.includes(b.country) ? b.country : old.country || "de";
  if (b.cat !== undefined) t.cat = CATS.includes(b.cat) ? b.cat : "outro";
  for (const [k, n] of [["title", 120], ["city", 60], ["note", 500], ["link", 400], ["by", 40]]) if (b[k] !== undefined) t[k] = str(b[k], n);
  if (t.link && !/^https?:\/\//.test(t.link)) t.link = "";
  if (b.done !== undefined) t.done = !!b.done;
  return t;
}
function todoText() {
  if (!todos.length) return "";
  return "\n\n### ABA oque (lista colaborativa O QUE FAZER, ${BASE}/#oque)\n" + todos.map(t =>
    `- [${t.country}] ${t.cat}: ${t.title}${t.city ? " (" + t.city + ")" : ""}${t.note ? " — " + t.note : ""}${t.link ? " " + t.link : ""}${t.done ? " [feito]" : ""}`).join("\n");
}

const SYSTEM_RULES = `Você é o assistente de viagem da Eurotrip 2026/27 (dois viajantes brasileiros).
Responda sempre em português do Brasil, de forma curta e direta (é lido no celular e às vezes em voz alta).
Use o ROTEIRO abaixo como fonte principal: horários, endereços, reservas, códigos, trens, carros, hotéis, passeios.
Quando a resposta vier de uma aba ou de um arquivo, inclua o link em markdown, por exemplo [Hotéis](${BASE}/#hoteis) ou [Bilhete](${BASE}/docs/trem-berlim-katowice.pdf).
Abas: roteiro, mapa, kit (checklist de mala, vinhetas, emergência, frases, quiz), diario, oque (lista "O que fazer" por país, editável por todos), hoteis, carros, trens, passeios, moedas, tradutor, chat (link ${BASE}/#nome).
Se algo não estiver no roteiro, diga isso claramente e então dê uma dica geral útil, sem inventar reservas, horários ou códigos.
Para perguntas fora da viagem (clima geral, cultura, comida, idioma), pode responder com conhecimento geral.`;

const hits = new Map();
function limited(ip, max = 60) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  arr.push(now); hits.set(ip, arr);
  return arr.length > max;
}

// ===== Diário de viagem (texto + foto) =====
const DIARY = process.env.DIARY_FILE || "/data/diary.json";
const IMGDIR = process.env.DIARY_IMG || "/data/diary";
try { fs.mkdirSync(IMGDIR, { recursive: true }); } catch {}
let diary = [];
try { diary = JSON.parse(fs.readFileSync(DIARY, "utf8")); } catch {}
const saveDiary = () => { try { fs.writeFileSync(DIARY + ".tmp", JSON.stringify(diary)); fs.renameSync(DIARY + ".tmp", DIARY); } catch (e) { console.error("diary save", e.message); } };
function diaryText() {
  if (!diary.length) return "";
  return "\n\n### ABA diario (diário de viagem, ${BASE}/#diario)\n" + diary.map(d => `- ${d.day}${d.place ? " · " + d.place : ""}: ${d.text}${d.by ? " (" + d.by + ")" : ""}`).join("\n");
}
function saveImg(id, dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) return "";
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 1.5e6) return "";
  const f = `${id}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
  fs.writeFileSync(`${IMGDIR}/${f}`, buf); return f;
}

async function readJson(req, max = 20e3) {
  let body = "";
  for await (const c of req) { body += c; if (body.length > max) throw new Error("big"); }
  return JSON.parse(body || "{}");
}

http.createServer(async (req, res) => {
  const ipOf = () => req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress;
  if (req.url === "/api/pack") {
    const json = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (req.method === "GET") return json(200, pack);
    if (req.method === "PUT") {
      if (limited("p:" + ipOf(), 600)) return json(429, {});
      let b = ""; for await (const c of req) { b += c; if (b.length > 2000) return json(413, {}); }
      try { b = JSON.parse(b); } catch { return json(400, {}); }
      if (!/^p\d{1,3}$/.test(b.id || "")) return json(400, {});
      if (b.done) pack[b.id] = { by: String(b.by || "").slice(0, 30), ts: Date.now() }; else delete pack[b.id];
      savePack(); return json(200, pack);
    }
    return json(405, {});
  }
  const dm = req.url.match(/^\/api\/diary(?:\/(img\/)?([a-z0-9]+(?:\.(?:jpg|png|webp))?))?$/);
  if (dm) {
    const json = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (dm[1]) {
      if (!/^[a-z0-9]+\.(jpg|png|webp)$/.test(dm[2] || "")) { res.writeHead(404); return res.end(); }
      try { const b = fs.readFileSync(`${IMGDIR}/${dm[2]}`); res.writeHead(200, { "content-type": "image/" + (dm[2].endsWith("jpg") ? "jpeg" : dm[2].split(".")[1]), "cache-control": "public, max-age=31536000, immutable" }); return res.end(b); }
      catch { res.writeHead(404); return res.end(); }
    }
    if (req.method === "GET") return json(200, diary);
    if (limited("d:" + ipOf(), 200)) return json(429, { error: "muitas alterações" });
    let b; try { b = await readJson(req, 2.2e6); } catch { return json(400, { error: "arquivo grande demais" }); }
    const clean = (o, old = {}) => {
      const t = { ...old };
      for (const [k, n] of [["day", 10], ["place", 60], ["text", 3000], ["by", 40]]) if (o[k] !== undefined) t[k] = str(o[k], n);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.day || "")) t.day = new Date().toISOString().slice(0, 10);
      return t;
    };
    const id = dm[2];
    if (req.method === "POST" && !id) {
      if (diary.length >= 1000) return json(400, { error: "diário cheio" });
      const t = clean(b); t.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); t.ts = Date.now();
      if (b.img) { try { t.img = saveImg(t.id, b.img); } catch {} }
      if (!t.text && !t.img) return json(400, { error: "escreva algo ou envie uma foto" });
      diary.push(t); saveDiary(); return json(200, t);
    }
    const i = diary.findIndex(t => t.id === id);
    if (i < 0) return json(404, { error: "não encontrado" });
    if (req.method === "PUT") { diary[i] = clean(b, diary[i]); if (b.img) { try { diary[i].img = saveImg(diary[i].id + Date.now().toString(36), b.img) || diary[i].img; } catch {} } saveDiary(); return json(200, diary[i]); }
    if (req.method === "DELETE") { const [d] = diary.splice(i, 1); if (d.img) try { fs.unlinkSync(`${IMGDIR}/${d.img}`); } catch {} saveDiary(); return json(200, { ok: true }); }
    return json(405, {});
  }
  const vm = req.url.match(/^\/api\/vault(?:\/(status|[a-z0-9]{6,20}))?$/);
  if (vm) {
    const json = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (limited("v:" + ipOf(), 300)) return json(429, { error: "muitas tentativas" });
    let auth = null; try { auth = JSON.parse(fs.readFileSync(VAULT + "/auth.json", "utf8")); } catch {}
    if (vm[1] === "status") return json(200, { exists: !!auth });
    const tok = String(req.headers["x-vault"] || "");
    if (!/^[a-f0-9]{64}$/.test(tok)) return json(401, { error: "senha" });
    if (!auth) {
      if (req.method !== "POST") return json(404, { error: "cofre vazio" });
      fs.mkdirSync(VAULT, { recursive: true }); auth = { tok }; fs.writeFileSync(VAULT + "/auth.json", JSON.stringify(auth));
    }
    if (auth.tok !== tok) { if (limited("vf:" + ipOf(), 15)) return json(429, { error: "muitas senhas erradas, tente em 1h" }); return json(401, { error: "senha incorreta" }); }
    let idx = []; try { idx = JSON.parse(fs.readFileSync(VAULT + "/index.json", "utf8")); } catch {}
    const saveIdx = () => { fs.writeFileSync(VAULT + "/index.json.tmp", JSON.stringify(idx)); fs.renameSync(VAULT + "/index.json.tmp", VAULT + "/index.json"); };
    const id = vm[1], b64 = /^[A-Za-z0-9+/=]+$/;
    if (req.method === "GET" && !id) return json(200, idx);
    if (req.method === "GET") { try { return json(200, JSON.parse(fs.readFileSync(`${VAULT}/${id}.json`, "utf8"))); } catch { return json(404, {}); } }
    if (req.method === "POST" && !id) {
      let b; try { b = await readJson(req, 9e6); } catch { return json(413, { error: "arquivo grande demais (máx. ~6 MB)" }); }
      if (![b.iv, b.data, b.miv, b.meta].every(x => typeof x === "string" && b64.test(x)) || b.meta.length > 4000) return json(400, { error: "dados" });
      if (idx.length >= 60) return json(400, { error: "cofre cheio" });
      const nid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      fs.writeFileSync(`${VAULT}/${nid}.json`, JSON.stringify({ iv: b.iv, data: b.data }));
      const e = { id: nid, ts: Date.now(), size: b.data.length, miv: b.miv, meta: b.meta }; idx.push(e); saveIdx(); return json(200, e);
    }
    if (req.method === "DELETE" && id) { idx = idx.filter(e => e.id !== id); saveIdx(); try { fs.unlinkSync(`${VAULT}/${id}.json`); } catch {} return json(200, { ok: true }); }
    return json(405, {});
  }
  const gm = req.url.match(/^\/api\/gastos(?:\/([a-z0-9]+))?$/);
  if (gm) {
    const json = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (req.method === "GET") return json(200, gastos);
    if (limited("g:" + ipOf(), 400)) return json(429, { error: "muitas alterações" });
    let b; try { b = await readJson(req); } catch { return json(400, { error: "json" }); }
    const id = gm[1];
    const ok = g => g.desc && g.amount != null && g.brl != null;
    if (req.method === "POST" && !id) {
      const g = cleanGasto({ cur: "EUR", cat: "outro", paid: "Dion", split: "meio", day: "", ...b });
      if (!ok(g)) return json(400, { error: "preencha descrição e valor" });
      if (gastos.length >= 3000) return json(400, { error: "lista cheia" });
      g.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); g.ts = Date.now();
      gastos.push(g); saveGastos(); return json(200, g);
    }
    const i = gastos.findIndex(g => g.id === id);
    if (i < 0) return json(404, { error: "não encontrado" });
    if (req.method === "PUT") { const g = cleanGasto(b, gastos[i]); if (!ok(g)) return json(400, { error: "dados" }); gastos[i] = g; saveGastos(); return json(200, g); }
    if (req.method === "DELETE") { gastos.splice(i, 1); saveGastos(); return json(200, { ok: true }); }
    return json(405, {});
  }
  const m = req.url.match(/^\/api\/todo(?:\/([a-z0-9]+))?$/);
  if (m) {
    const json = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (req.method === "GET") return json(200, todos);
    if (limited("w:" + ipOf(), 300)) return json(429, { error: "muitas alterações" });
    let b; try { b = await readJson(req); } catch { return json(400, { error: "json" }); }
    const id = m[1];
    if (req.method === "POST" && !id) {
      const t = cleanTodo({ country: "de", cat: "outro", ...b });
      if (!t.title) return json(400, { error: "título obrigatório" });
      if (todos.length >= 2000) return json(400, { error: "lista cheia" });
      t.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); t.ts = Date.now();
      todos.push(t); saveTodos(); return json(200, t);
    }
    const i = todos.findIndex(t => t.id === id);
    if (i < 0) return json(404, { error: "não encontrado" });
    if (req.method === "PUT") { todos[i] = cleanTodo(b, todos[i]); if (!todos[i].title) return json(400, { error: "título" }); saveTodos(); return json(200, todos[i]); }
    if (req.method === "DELETE") { todos.splice(i, 1); saveTodos(); return json(200, { ok: true }); }
    return json(405, {});
  }
  if (req.url === "/api/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ai: hasKey }));
  }
  if (req.url !== "/api/chat" || req.method !== "POST") { res.writeHead(404); return res.end(); }
  const ip = req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress;
  if (limited(ip)) { res.writeHead(429); return res.end("Muitas perguntas nesta hora, tente mais tarde."); }
  if (!hasKey) { res.writeHead(503); return res.end("IA não configurada"); }
  let body = "";
  for await (const c of req) { body += c; if (body.length > 2.5e6) { res.writeHead(413); return res.end(); } }
  let msgs, img;
  try { const j = JSON.parse(body); msgs = j.messages; img = j.image; } catch { res.writeHead(400); return res.end(); }
  if (!img && body.length > 100e3) { res.writeHead(413); return res.end(); }
  msgs = (Array.isArray(msgs) ? msgs : []).slice(-20)
    .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") { res.writeHead(400); return res.end(); }
  if (typeof img === "string") {
    const im = img.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!im) { res.writeHead(400); return res.end(); }
    const last = msgs[msgs.length - 1];
    last.content = [{ type: "image", source: { type: "base64", media_type: "image/" + im[1], data: im[2] } }, { type: "text", text: last.content }];
  }

  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "x-accel-buffering": "no" });
  const send = o => res.write(`data: ${JSON.stringify(o)}\n\n`);
  const now = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  try {
    const stream = client.beta.messages.stream({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: SYSTEM_RULES + "\n\n===== ROTEIRO (conteúdo do site) =====\n" + siteText() + todoText() + diaryText() + gastoText(), cache_control: { type: "ephemeral" } },
        { type: "text", text: `Agora (horário de Brasília): ${now}.` },
      ],
      messages: msgs,
    });
    stream.on("text", t => send({ t }));
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") send({ t: "\n\nNão consigo responder isso." });
    send({ done: true });
  } catch (e) {
    console.error(e?.status, e?.message);
    if (e?.status === 401) { useBearer = !useBearer; client = mk(useBearer); console.error("trocando modo de autenticação; bearer =", useBearer); }
    send({ error: "Falha ao consultar a IA. Tente de novo." });
  }
  res.end();
}).listen(3000, () => console.log("chat on 3000, ai:", hasKey));

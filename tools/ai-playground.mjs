/* หน้าเว็บทดลองคุยกับเอไอ LINE (รันในเครื่องเท่านั้น ไม่ขึ้นเซิร์ฟเวอร์จริง · ไม่แตะฐานข้อมูล ไม่ส่งอะไรเข้า LINE)
   ใช้ prompt + ด่านตรวจชุดเดียวกับระบบจริง (backend/src/modules/line/line.flow.ts)
   รัน:  npm run ai:play   แล้วเปิด http://localhost:8799
   อ่าน OLLAMA_URL / OLLAMA_MODEL จาก backend/.env (ปรับได้ในหน้าเว็บ) */
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOT_FIXED_RE, isRepeat, humanizePrompt, humanizeOk, intakeCat, intakeStep, INTAKE_DONE, draftPrompt, safeReply, isSkipReply, modePerms, replyPlan, AI_MODE_RULE, AI_GREET, AI_SECURITY, SECURITY_RE, OUT_OF_SCOPE_RE } from '../backend/src/modules/line/line.flow.ts';

const env = {};
try { for (const l of readFileSync(fileURLToPath(new URL('../backend/.env', import.meta.url)), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*(OLLAMA_\w+)\s*=\s*(.*?)\s*$/); if (m) env[m[1]] = m[2]; } } catch { /* ไม่มี .env: กรอกในหน้าเว็บ */ }
const DEF = { url: process.env.OLLAMA_URL || env.OLLAMA_URL || 'http://localhost:11434', model: process.env.OLLAMA_REPLY_MODEL || env.OLLAMA_REPLY_MODEL || process.env.OLLAMA_MODEL || env.OLLAMA_MODEL || 'gemma4:12b-it-qat' };

/* ขั้นสุดท้ายเหมือนระบบจริง: ทุกคำตอบผ่านกฎ humanizer (ไม่ผ่านด่าน = ใช้ข้อความเดิม) */
async function humanize(text, url, model) {
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, prompt: humanizePrompt(text), stream: false, think: false, options: { temperature: 0.3, num_predict: 200 } }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) return { text, note: `humanize: Ollama HTTP ${r.status} ใช้ข้อความเดิม` };
    const out = String((await r.json()).response ?? '').trim().replace(/^ข้อความใหม่\s*:\s*/, '').replace(/^["“]+|["”]+$/g, '');
    return humanizeOk(text, out) ? { text: out, note: out === text ? 'humanize: เหมือนเดิม' : `humanize: ปรับจาก "${text}"` } : { text, note: `humanize: ไม่ผ่านด่าน ใช้ข้อความเดิม (โมเดลเขียนว่า "${out.slice(0, 80)}")` };
  } catch (e) { return { text, note: `humanize: เรียกไม่ได้ (${e.message}) ใช้ข้อความเดิม` }; }
}
async function decide(args) {
  const r = await decide0(args);
  if (!r.reply) return r;
  const h = await humanize(r.reply, args.url, args.model);
  return { ...r, reply: h.text, why: `${r.why} · ${h.note}` };
}
/* เหมือน autoReply ในระบบจริง: คืน { reply, why, raw } — reply = null คือเงียบ */
async function decide0({ msgs, mode, url, model, extra }) {
  const last = [...msgs].reverse().find(m => m.who === 'customer'), text = String(last?.text ?? '').trim();
  const sent = msgs.filter(m => m.who === 'ai').length, st = modePerms({ enabled: true, mode, greetText: null });
  const plan = replyPlan({ allowGreet: st.allowGreet, allowReply: st.allowReply, open: true, staffIn: false, sent, isText: !!text });
  if (plan === 'none') return { reply: null, why: mode === 'collect' ? 'โหมด "เก็บอย่างเดียว" — เอไอไม่ตอบ' : 'ถึงขีดจำกัดการตอบต่องาน หรือโหมดนี้ตอบแล้วครั้งเดียว — เงียบ' };
  const oos = !SECURITY_RE.test(text) && OUT_OF_SCOPE_RE.test(text), asked = msgs.filter(m => m.intake).length, idx = Math.max(0, ...msgs.filter(m => m.intake).map(m => m.next ?? 0));
  const intake = () => { const talk = msgs.map(m => m.text).join('\n'); const step = intakeStep(intakeCat(msgs.filter(m => m.who === 'customer').map(m => m.text).join(' ')), idx, talk); return step && step.q === INTAKE_DONE ? { reply: null, handoff: true, why: 'ถามครบแล้ว — เงียบ + แจ้งเตือนช่างให้เข้ามาตอบ' } : step ? { reply: step.q, intake: true, next: step.next, why: `โหมดปกติ: ถามเก็บข้อมูลข้อ ${asked + 1}` } : { reply: null, why: 'เก็บข้อมูลครบแล้ว — เงียบ รอช่าง' }; };
  if (mode === 'normal' && (oos || asked > 0)) return intake();
  if (oos) return { reply: null, why: 'นอกขอบเขตเอไอ (ตรงรายการคำ) — เงียบ รอช่าง' };
  const prevAi = msgs.filter(m => m.who === 'ai' && !m.intake).map(m => m.text);
  const handoff = why => ({ reply: null, handoff: true, why: `เงียบ + แจ้งเตือนช่างให้เข้ามาตอบ: ${why}` });
  if (st.allowSolve && prevAi.length && msgs.some(m => m.handoff)) return { reply: null, why: 'ส่งต่อช่างไปแล้ว — เอไอหยุดตอบงานนี้' };
  if (st.allowSolve && prevAi.length && NOT_FIXED_RE.test(text)) return handoff('ลูกค้าลองแล้วไม่หาย');
  if (plan === 'greet') return { reply: AI_GREET, why: 'โหมดตอบรับ: ส่งข้อความรับเรื่องตายตัว' };
  if (SECURITY_RE.test(text)) return { reply: AI_SECURITY, why: 'เรื่องความปลอดภัย: ข้อความตายตัว ไม่ใช้เอไอ' };
  const talk = msgs.map(m => `${m.who === 'customer' ? 'ลูกค้า' : 'ช่าง'}: ${String(m.text).replace(/\s+/g, ' ').slice(0, 500)}`).join('\n');
  const extraBlock = extra?.trim() ? `ข้อมูลเพิ่มเติมที่ต้องทำตาม:\n${extra.trim()}` : '';
  const prompt = draftPrompt(talk, extraBlock, AI_MODE_RULE[mode] ?? '');
  let raw = '';
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false, think: false, options: { temperature: 0.5, num_predict: 200 } }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) return { reply: null, why: `Ollama ตอบ HTTP ${r.status}`, error: true };
    raw = String((await r.json()).response ?? '').trim().replace(/^ช่าง\s*:\s*/, '').replace(/^["“]+|["”]+$/g, '').slice(0, 1000);
  } catch (e) { return { reply: null, why: `เรียก Ollama ไม่ได้: ${e.message}`, error: true }; }
  if (st.allowSolve && prevAi.length && (isSkipReply(raw) || isRepeat(raw, prevAi))) return { ...handoff('เอไอไม่มีวิธีใหม่ที่ไม่ซ้ำเดิม'), raw };
  if (isSkipReply(raw)) return mode === 'normal' ? { ...intake(), raw } : { reply: null, why: 'เอไอเลือกไม่ตอบ (SKIP) — นอกขอบเขต', raw };
  if (!safeReply(raw)) return { reply: sent ? null : AI_GREET, why: sent ? 'คำตอบไม่ผ่านด่านตรวจ — เงียบ' : 'คำตอบไม่ผ่านด่านตรวจ — ใช้ข้อความรับเรื่องแทน', raw };
  return { reply: raw, why: 'ผ่านด่านตรวจ', raw };
}

const PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ลองคุยกับเอไอ</title>
<style>
:root{color-scheme:light dark;--b:#d0d5dd;--p:#2563eb}
body{font:15px/1.5 system-ui,"Noto Sans Thai",sans-serif;margin:0;display:grid;grid-template-columns:300px 1fr;height:100vh}
aside{padding:16px;border-right:1px solid var(--b);overflow:auto;display:flex;flex-direction:column;gap:10px}
main{display:flex;flex-direction:column;min-width:0}
h1{font-size:17px;margin:0}label{font-size:13px;display:flex;flex-direction:column;gap:3px}
input,select,textarea{font:inherit;padding:6px 8px;border:1px solid var(--b);border-radius:8px;background:transparent;color:inherit}
textarea{resize:vertical}small{opacity:.7}
#log{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
.m{max-width:70%;padding:8px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word}
.c{align-self:flex-start;background:#8882}.a{align-self:flex-end;background:var(--p);color:#fff}
.n{align-self:center;font-size:12px;opacity:.75;text-align:center;max-width:90%}.n.err{color:#dc2626;opacity:1}
form{display:flex;gap:8px;padding:12px;border-top:1px solid var(--b)}form input{flex:1}
button{font:inherit;padding:6px 14px;border:1px solid var(--b);border-radius:8px;background:transparent;color:inherit;cursor:pointer}
button.p{background:var(--p);color:#fff;border-color:var(--p)}
@media(max-width:760px){body{grid-template-columns:1fr;height:auto}aside{border:0}}
</style>
<aside>
<h1>ลองคุยกับเอไอ LINE</h1><small>รันในเครื่องนี้เท่านั้น · ไม่ส่งเข้า LINE ไม่แตะฐานข้อมูล · ใช้ prompt และด่านตรวจเดียวกับระบบจริง</small>
<label>โหมดเอไอ<select id="mode"><option value="normal">normal — ตอบปกติ (แนะนำแก้เบื้องต้น)</option><option value="greet">greet — รับเรื่องอย่างเดียว</option><option value="collect">collect — เก็บเฉยๆ</option></select></label>
<label>Ollama URL<input id="url"></label>
<label>โมเดล<input id="model"></label>
<label>ความรู้/กฎที่ลองเพิ่ม (ใส่ใน prompt เฉพาะหน้านี้)<textarea id="extra" rows="7" placeholder="เช่น&#10;- เครื่องปริ้นยี่ห้อ X ให้กดปุ่ม Reset ค้าง 5 วินาที&#10;- ถ้าลูกค้าถามเรื่อง VPN ให้ถามว่าใช้โปรแกรมอะไร"></textarea></label>
<button id="clr" type="button">ล้างแชท เริ่มลูกค้าใหม่</button>
<small>กฎจริงของระบบอยู่ใน line.flow.ts (AI_BASICS, OUT_OF_SCOPE_RE) — ข้อความที่ลองเพิ่มตรงนี้ไม่ถูกบันทึก</small>
</aside>
<main><div id="log"></div>
<form id="f"><input id="t" placeholder="พิมพ์เป็นลูกค้า เช่น ปริ้นเตอร์ปริ้นไม่ออกครับ" autocomplete="off" autofocus><button class="p">ส่ง</button></form></main>
<script>
const $=id=>document.getElementById(id),log=$('log'),DEF=__DEF__;let msgs=[];
$('url').value=DEF.url;$('model').value=DEF.model;   // ค่าที่เคยแก้ในหน้านี้จะถูกจำไว้ (localStorage) ทับค่าเริ่ม
for(const k of ['mode','url','model','extra']){const v=localStorage.getItem('aiplay-'+k);if(v!=null)$(k).value=v;$(k).addEventListener('change',()=>localStorage.setItem('aiplay-'+k,$(k).value))}
function add(c,t){const d=document.createElement('div');d.className='m '+c;d.textContent=t;log.append(d);log.scrollTop=log.scrollHeight;return d}
function note(t,err){const d=add('n'+(err?' err':''),t);return d}
$('clr').onclick=()=>{msgs=[];log.innerHTML='';$('t').focus()};
$('f').onsubmit=async e=>{e.preventDefault();const text=$('t').value.trim();if(!text)return;$('t').value='';
 add('c',text);msgs.push({who:'customer',text});const w=note('เอไอกำลังคิด…');const t0=Date.now();
 try{const r=await(await fetch('/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({msgs,mode:$('mode').value,url:$('url').value,model:$('model').value,extra:$('extra').value})})).json();
  w.remove();const s=((Date.now()-t0)/1000).toFixed(1);
  if(r.reply){add('a',r.reply);msgs.push({who:'ai',text:r.reply,intake:!!r.intake,next:r.next,handoff:!!r.handoff})}
  note('('+r.why+' · '+s+' วินาที'+(r.raw&&r.raw!==r.reply?' · เอไอพิมพ์ว่า: '+r.raw:'')+')',r.error);
 }catch(x){w.remove();note('ผิดพลาด: '+x.message,1)}};
</script>`.replace('__DEF__', JSON.stringify(DEF).replace(/</g, '\\u003c'));

http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/chat') {
    let body = ''; for await (const c of req) { body += c; if (body.length > 200_000) return res.writeHead(413).end(); }
    let out; try { out = await decide(JSON.parse(body)); } catch (e) { out = { reply: null, why: `ผิดพลาด: ${e.message}`, error: true }; }
    return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
  }
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE);
  res.writeHead(404).end();
}).listen(Number(process.env.PORT) || 8799, '127.0.0.1', () => console.log('ลองคุยกับเอไอ: http://localhost:8799  (Ollama ' + DEF.url + ' · ' + DEF.model + ')'));

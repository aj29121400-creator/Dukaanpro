'use strict';
/* ===== DukaanPro - all app logic. Data is kept in localStorage. ===== */
const KEY = 'dukaanpro_v1';
let db, view = 'dash', cart = [], bill = { cust: '', disc: 0, gst: 0, method: 'Cash' };
let rep = { from: '', to: '' };

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;
const money = n => '₹' + (+n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dk = d => { d = new Date(d); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const fd = d => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const val = id => ($('#' + id).value || '').trim();
const num = id => parseFloat($('#' + id).value);

/* ---------- Language (English / Hindi) ---------- */
const TX = {
  dash: ['Dashboard', 'डैशबोर्ड'], bill: ['New Bill', 'नया बिल'], bills: ['Bills', 'बिल'], prod: ['Products', 'प्रोडक्ट'],
  cust: ['Customers', 'ग्राहक'], udh: ['Udhaar', 'उधार'], rep: ['Reports', 'रिपोर्ट'], set: ['Settings', 'सेटिंग्स'],
  tsales: ["Today's Sales", 'आज की बिक्री'], tprofit: ["Today's Profit", 'आज का मुनाफ़ा'], low: ['Low Stock', 'कम स्टॉक'],
  recent: ['Recent Transactions', 'हाल के लेन-देन'], quick: ['Quick Actions', 'त्वरित कार्य'], notxn: ['No transactions yet. Create your first bill!', 'अभी कोई लेन-देन नहीं। पहला बिल बनाएं!'],
  nolow: ['All products have enough stock.', 'सभी प्रोडक्ट का स्टॉक पर्याप्त है।'], left: ['left', 'बचा'],
  add: ['Add', 'जोड़ें'], edit: ['Edit', 'बदलें'], del: ['Delete', 'हटाएं'], save: ['Save', 'सेव'], cancel: ['Cancel', 'रद्द'], yes: ['Yes, continue', 'हाँ'], confirm: ['Please confirm', 'पुष्टि करें'],
  search: ['Search...', 'खोजें...'], name: ['Name', 'नाम'], mobile: ['Mobile', 'मोबाइल'], addr: ['Address', 'पता'], total: ['Total', 'कुल'],
  none: ['Nothing found. Tap Add to create one.', 'कुछ नहीं मिला। जोड़ने के लिए Add दबाएं।'], hist: ['History', 'इतिहास'], pending: ['Pending', 'बाकी'], partial: ['Partial', 'आंशिक'], paid: ['Paid', 'चुकाया'],
  sku: ['Product code / SKU', 'प्रोडक्ट कोड'], barcode: ['Barcode (optional)', 'बारकोड (वैकल्पिक)'], cat: ['Category', 'श्रेणी'], cost: ['Purchase price', 'खरीद भाव'], price: ['Selling price', 'बिक्री भाव'], stock: ['Stock', 'स्टॉक'], lowat: ['Low stock alert at', 'कम स्टॉक सीमा'],
  all: ['All', 'सभी'], walkin: ['Walk-in customer', 'सामान्य ग्राहक'], disc: ['Discount (₹)', 'छूट (₹)'], gst: ['GST %', 'GST %'], method: ['Payment', 'भुगतान'], sub: ['Subtotal', 'उप-योग'], gtotal: ['Grand Total', 'कुल योग'],
  savebill: ['Save Bill', 'बिल सेव करें'], print: ['Print / PDF', 'प्रिंट / PDF'], wa: ['WhatsApp', 'व्हाट्सऐप'], paynow: ['Record payment', 'भुगतान लिखें'], full: ['Full amount', 'पूरी रकम'],
  amount: ['Amount (₹)', 'रकम (₹)'], note: ['Note', 'नोट'], outst: ['Total outstanding', 'कुल बकाया'], from: ['From', 'से'], to: ['To', 'तक'], revenue: ['Revenue', 'कुल बिक्री'], pcost: ['Purchase cost', 'खरीद लागत'],
  profit: ['Gross profit', 'सकल मुनाफ़ा'], discounts: ['Discounts', 'छूट'], best: ['Best-selling products', 'सबसे ज़्यादा बिकने वाले'], bkp: ['Backup (download)', 'बैकअप (डाउनलोड)'], rst: ['Restore from backup', 'बैकअप से वापस लाएं'],
  shop: ['Shop name', 'दुकान का नाम'], gstno: ['GST number (optional)', 'GST नंबर (वैकल्पिक)'], logo: ['Shop logo', 'दुकान का लोगो'], tcust: ['Customers', 'ग्राहक'], tprod: ['Products', 'प्रोडक्ट'], tudh: ['Total Udhaar', 'कुल उधार'],
  sales: ['Sales', 'बिक्री'], qty: ['Qty', 'मात्रा'], today: ['Today', 'आज'], week: ['7 days', '7 दिन'], month: ['This month', 'इस महीने'], year: ['This year', 'इस साल']
};
const t = k => (TX[k] || [k, k])[db.lang === 'hi' ? 1 : 0];
function toggleLang() { db.lang = db.lang === 'en' ? 'hi' : 'en'; save(); render(); }

/* ---------- Storage ---------- */
const blank = () => ({ shop: { name: 'My Dukaan', addr: '', mobile: '', gst: '', logo: '' }, lang: 'en', customers: [], products: [], bills: [], ledger: [], inv: 0 });
function load() {
  try { db = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { db = blank(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch (e) { toast('Could not save - storage full / सेव नहीं हुआ', 'err'); return false; }
}
// Pending udhaar of a customer = credits - payments (always recalculated, never drifts)
const balance = cid => r2(db.ledger.filter(l => l.cid === cid).reduce((s, l) => s + (l.type === 'credit' ? l.amt : -l.amt), 0));
const totalUdhaar = () => r2(db.customers.reduce((s, c) => s + Math.max(0, balance(c.id)), 0));
const billProfit = b => r2(b.sub - b.items.reduce((s, i) => s + i.cost * i.qty, 0) - b.disc); // GST excluded

/* ---------- Toast / Modal ---------- */
function toast(m, c = '') {
  const e = document.createElement('div'); e.className = 'toast ' + c; e.textContent = m;
  $('#toasts').appendChild(e); setTimeout(() => e.remove(), 2600);
}
// btns: [{t, c, f}] - f returning false keeps the popup open. A Cancel button is always added.
function modal(title, body, btns) {
  const bg = document.createElement('div'); bg.className = 'mbg';
  bg.innerHTML = `<div class="modal"><h3>${esc(title)}</h3>${body}<div class="acts"></div></div>`;
  const a = bg.querySelector('.acts');
  [{ t: t('cancel'), c: 'light' }, ...(btns || [])].forEach(b => {
    const e = document.createElement('button'); e.className = 'btn ' + (b.c || ''); e.textContent = b.t;
    e.onclick = () => { if (!b.f || b.f() !== false) bg.remove(); }; a.appendChild(e);
  });
  $('#modal').appendChild(bg);
}
const ask = (msg, f) => modal(t('confirm'), `<p style="margin-top:8px">${esc(msg)}</p>`, [{ t: t('yes'), c: 'red', f }]);
const bad = m => { toast(m, 'err'); return false; };

/* ---------- Router ---------- */
const NAV = [['dash', '📊'], ['bill', '🧾'], ['bills', '📄'], ['prod', '📦'], ['cust', '👥'], ['udh', '📒'], ['rep', '📈'], ['set', '⚙️']];
function go(v) { view = v; render(); window.scrollTo(0, 0); }
function render() {
  $('#nav').innerHTML = NAV.map(n => `<button class="${n[0] === view ? 'on' : ''}" onclick="go('${n[0]}')">${n[1]} ${t(n[0])}</button>`).join('');
  $('#title').textContent = '🏪 ' + db.shop.name;
  $('#lang').textContent = db.lang === 'en' ? 'हिं' : 'EN';
  $('#app').innerHTML = V[view]();
  if (L[view]) L[view]();
}
const V = {}, L = {};
const searchBox = (extra = '') => `<div class="card"><input id="q" placeholder="${t('search')}" oninput="L[view]()">${extra}</div>`;
const custName = id => (db.customers.find(c => c.id === id) || {}).name;

/* ---------- Dashboard ---------- */
V.dash = () => {
  const today = dk(new Date()), tb = db.bills.filter(b => dk(b.date) === today);
  const low = db.products.filter(p => p.stock <= p.low);
  const recent = [...db.bills].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  const q = [['bill', 'green'], ['cust', 'light'], ['prod', 'light'], ['udh', 'light'], ['rep', 'light'], ['set', 'light']];
  return `<div class="grid">
    <div class="stat g"><small>${t('tsales')}</small><b>${money(tb.reduce((s, b) => s + b.total, 0))}</b></div>
    <div class="stat g"><small>${t('tprofit')}</small><b>${money(tb.reduce((s, b) => s + billProfit(b), 0))}</b></div>
    <div class="stat r"><small>${t('tudh')}</small><b>${money(totalUdhaar())}</b></div>
    <div class="stat"><small>${t('tcust')}</small><b>${db.customers.length}</b></div>
    <div class="stat"><small>${t('tprod')}</small><b>${db.products.length}</b></div>
    <div class="stat a"><small>${t('low')}</small><b>${low.length}</b></div></div>
    <div class="card"><h2>${t('quick')}</h2><div class="acts" style="margin:0">${q.map(x => `<button class="btn ${x[1]}" onclick="go('${x[0]}')">${t(x[0])}</button>`).join('')}</div></div>
    <div class="card"><h2>⚠️ ${t('low')}</h2>${low.length ? low.map(p => `<div class="row"><div>${esc(p.name)}<small>${esc(p.cat)}</small></div><span class="badge ${p.stock <= 0 ? 'b-r' : 'b-a'}">${p.stock} ${t('left')}</span></div>`).join('') : `<div class="empty">${t('nolow')}</div>`}</div>
    <div class="card"><h2>${t('recent')}</h2>${recent.length ? recent.map(b => `<div class="row" onclick="showBill('${b.id}')"><div>${esc(b.no)}<small>${esc(b.cname || t('walkin'))} · ${fd(b.date)}</small></div><div style="text-align:right"><b>${money(b.total)}</b><small>${b.method}</small></div></div>`).join('') : `<div class="empty">${t('notxn')}</div>`}</div>`;
};

/* ---------- Customers ---------- */
V.cust = () => `<button class="btn green" onclick="custForm()">+ ${t('add')}</button><div style="height:10px"></div>${searchBox()}<div class="card" id="list"></div>`;
L.cust = () => {
  const q = val('q').toLowerCase();
  const list = db.customers.filter(c => (c.name + c.mobile).toLowerCase().includes(q));
  $('#list').innerHTML = list.length ? list.map(c => {
    const tp = db.bills.filter(b => b.cid === c.id).reduce((s, b) => s + b.total, 0), bal = balance(c.id);
    return `<div class="row"><div><b>${esc(c.name)}</b><small>${esc(c.mobile)} ${esc(c.addr)}</small><small>${t('total')}: ${money(tp)} ${bal > 0 ? `· <span class="badge b-r">${t('udh')} ${money(bal)}</span>` : ''}</small></div>
      <div class="acts" style="margin:0"><button class="btn light sm" onclick="custHist('${c.id}')">${t('hist')}</button><button class="btn light sm" onclick="custForm('${c.id}')">${t('edit')}</button><button class="btn red sm" onclick="custDel('${c.id}')">${t('del')}</button></div></div>`;
  }).join('') : `<div class="empty">${t('none')}</div>`;
};
function custForm(id) {
  const c = db.customers.find(x => x.id === id) || {};
  modal(id ? t('edit') : t('add'), `<label>${t('name')} *</label><input id="f_n" value="${esc(c.name)}"><label>${t('mobile')}</label><input id="f_m" type="tel" maxlength="10" value="${esc(c.mobile)}"><label>${t('addr')}</label><textarea id="f_a">${esc(c.addr)}</textarea>`, [{ t: t('save'), c: 'green', f: () => saveCust(id) }]);
}
function saveCust(id) {
  const name = val('f_n'), mobile = val('f_m'), addr = val('f_a');
  if (!name) return bad('Name is required / नाम ज़रूरी है');
  if (mobile && !/^\d{10}$/.test(mobile)) return bad('Mobile must be 10 digits / मोबाइल 10 अंक का हो');
  const c = db.customers.find(x => x.id === id);
  if (c) Object.assign(c, { name, mobile, addr }); else db.customers.push({ id: uid(), name, mobile, addr });
  save(); render(); toast('Saved ✓', 'ok');
}
function custDel(id) {
  if (balance(id) > 0) return toast('Clear udhaar before deleting / पहले उधार चुकाएं', 'err');
  ask(custName(id) + '?', () => { db.customers = db.customers.filter(c => c.id !== id); save(); render(); });
}
function custHist(id) {
  const bs = db.bills.filter(b => b.cid === id).sort((a, b) => new Date(b.date) - new Date(a.date));
  modal(custName(id), `<p>${t('total')}: <b>${money(bs.reduce((s, b) => s + b.total, 0))}</b> · ${t('udh')}: <b>${money(balance(id))}</b></p>` +
    (bs.length ? bs.map(b => `<div class="row"><div>${esc(b.no)}<small>${fd(b.date)} · ${b.method}</small></div><b>${money(b.total)}</b></div>`).join('') : `<div class="empty">${t('none')}</div>`), []);
}

/* ---------- Products & Stock ---------- */
V.prod = () => {
  const cats = [...new Set(db.products.map(p => p.cat).filter(Boolean))];
  return `<button class="btn green" onclick="prodForm()">+ ${t('add')}</button><div style="height:10px"></div>` +
    searchBox(`<select id="cf" onchange="L.prod()" style="margin-top:8px"><option value="">${t('all')}</option><option value="__low">⚠️ ${t('low')}</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select>`) + `<div class="card" id="list"></div>`;
};
L.prod = () => {
  const q = val('q').toLowerCase(), cf = $('#cf').value;
  const list = db.products.filter(p => (p.name + p.sku + p.barcode).toLowerCase().includes(q) && (!cf || (cf === '__low' ? p.stock <= p.low : p.cat === cf)));
  $('#list').innerHTML = list.length ? list.map(p => `<div class="row"><div><b>${esc(p.name)}</b><small>${esc(p.sku)} ${esc(p.cat)}</small><small>${t('cost')} ${money(p.cost)} · ${t('price')} ${money(p.price)}</small></div>
    <div style="text-align:right"><span class="badge ${p.stock <= 0 ? 'b-r' : p.stock <= p.low ? 'b-a' : 'b-g'}">${p.stock} ${t('left')}</span><div class="acts" style="margin-top:6px;justify-content:flex-end"><button class="btn light sm" onclick="prodForm('${p.id}')">${t('edit')}</button><button class="btn red sm" onclick="prodDel('${p.id}')">${t('del')}</button></div></div></div>`).join('') : `<div class="empty">${t('none')}</div>`;
};
function prodForm(id) {
  const p = db.products.find(x => x.id === id) || { low: 5 };
  modal(id ? t('edit') : t('add'), `<label>${t('name')} *</label><input id="f_n" value="${esc(p.name)}">
    <div class="two"><div><label>${t('sku')}</label><input id="f_s" value="${esc(p.sku)}"></div><div><label>${t('barcode')}</label><input id="f_b" value="${esc(p.barcode)}"></div></div>
    <label>${t('cat')}</label><input id="f_c" value="${esc(p.cat)}">
    <div class="two"><div><label>${t('cost')} *</label><input id="f_p" type="number" min="0" step="any" value="${p.cost ?? ''}"></div><div><label>${t('price')} *</label><input id="f_r" type="number" min="0" step="any" value="${p.price ?? ''}"></div>
    <div><label>${t('stock')} *</label><input id="f_t" type="number" min="0" step="any" value="${p.stock ?? ''}"></div><div><label>${t('lowat')}</label><input id="f_l" type="number" min="0" step="any" value="${p.low}"></div></div>`,
    [{ t: t('save'), c: 'green', f: () => saveProd(id) }]);
}
function saveProd(id) {
  const o = { name: val('f_n'), sku: val('f_s'), barcode: val('f_b'), cat: val('f_c'), cost: num('f_p'), price: num('f_r'), stock: num('f_t'), low: isNaN(num('f_l')) ? 5 : num('f_l') };
  if (!o.name) return bad('Name is required / नाम ज़रूरी है');
  if ([o.cost, o.price, o.stock, o.low].some(n => isNaN(n) || n < 0)) return bad('Prices and stock must be 0 or more / भाव और स्टॉक 0 या अधिक हों');
  if (o.sku && db.products.some(p => p.sku === o.sku && p.id !== id)) return bad('SKU already used / कोड पहले से है');
  const p = db.products.find(x => x.id === id);
  if (p) Object.assign(p, o); else db.products.push({ id: uid(), ...o });
  save(); render(); toast('Saved ✓', 'ok');
}
const prodDel = id => ask((db.products.find(p => p.id === id) || {}).name + '?', () => { db.products = db.products.filter(p => p.id !== id); cart = cart.filter(i => i.pid !== id); save(); render(); });

/* ---------- Billing ---------- */
function calc() {
  const sub = r2(cart.reduce((s, i) => { const p = db.products.find(x => x.id === i.pid); return s + (p ? p.price * i.qty : 0); }, 0));
  const disc = Math.min(Math.max(r2(+bill.disc || 0), 0), sub);
  const gst = r2((sub - disc) * (+bill.gst || 0) / 100);
  return { sub, disc, gst, total: r2(sub - disc + gst) };
}
V.bill = () => {
  const c = calc();
  return `<div class="card"><label>${t('cust')}</label><select onchange="bill.cust=this.value;render()"><option value="">${t('walkin')}</option>${db.customers.map(x => `<option value="${x.id}" ${bill.cust === x.id ? 'selected' : ''}>${esc(x.name)} ${esc(x.mobile)}</option>`).join('')}</select></div>
  <div class="card"><h2>${t('prod')}</h2><input id="ps" placeholder="${t('search')} (name / SKU / barcode)" oninput="fillSel()"><div class="two" style="margin-top:8px;grid-template-columns:3fr 1fr"><select id="psel"></select><button class="btn green" onclick="addCart()">+ ${t('add')}</button></div>
  ${cart.length ? cart.map(i => { const p = db.products.find(x => x.id === i.pid); return `<div class="row"><div>${esc(p.name)}<small>${money(p.price)} · ${p.stock} ${t('left')}</small></div><div class="acts" style="margin:0;flex-wrap:nowrap"><input type="number" min="0" step="any" value="${i.qty}" style="width:75px" onchange="setQty('${i.pid}',this.value)"><b style="min-width:70px;text-align:right">${money(p.price * i.qty)}</b><button class="btn red sm" onclick="cart=cart.filter(x=>x.pid!=='${i.pid}');render()">✕</button></div></div>`; }).join('') : `<div class="empty">${t('none')}</div>`}</div>
  <div class="card"><div class="two"><div><label>${t('disc')}</label><input type="number" min="0" step="any" value="${bill.disc || ''}" onchange="bill.disc=this.value;render()"></div>
  <div><label>${t('gst')}</label><select onchange="bill.gst=+this.value;render()">${[0, 5, 12, 18, 28].map(g => `<option ${bill.gst === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div></div>
  <label>${t('method')}</label><select onchange="bill.method=this.value;render()">${['Cash', 'UPI', 'Card', 'Udhaar'].map(m => `<option ${bill.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
  <div style="height:10px"></div><div class="tot"><span>${t('sub')}</span><span>${money(c.sub)}</span></div><div class="tot"><span>${t('disc')}</span><span>− ${money(c.disc)}</span></div><div class="tot"><span>GST ${bill.gst}%</span><span>${money(c.gst)}</span></div><div class="tot big"><span>${t('gtotal')}</span><span>${money(c.total)}</span></div>
  <div class="acts"><button class="btn green" onclick="saveBill()">✓ ${t('savebill')}</button></div></div>`;
};
L.bill = () => fillSel();
function fillSel() {
  const q = ($('#ps').value || '').toLowerCase().trim();
  let list = db.products.filter(p => p.stock > 0 && (p.name + ' ' + p.sku + ' ' + p.barcode).toLowerCase().includes(q));
  const exact = db.products.find(p => q && p.stock > 0 && (p.sku.toLowerCase() === q || p.barcode.toLowerCase() === q));
  if (exact) list = [exact];
  $('#psel').innerHTML = list.map(p => `<option value="${p.id}">${esc(p.name)} (${p.stock})</option>`).join('') || '<option value="">-</option>';
}
function addCart() {
  const p = db.products.find(x => x.id === $('#psel').value);
  if (!p) return toast('Select a product with stock / स्टॉक वाला प्रोडक्ट चुनें', 'err');
  const line = cart.find(i => i.pid === p.id);
  if (line) { if (line.qty + 1 > p.stock) return toast('Only ' + p.stock + ' in stock / सिर्फ ' + p.stock + ' बचे हैं', 'err'); line.qty++; }
  else cart.push({ pid: p.id, qty: 1 });
  render();
}
function setQty(pid, v) {
  const p = db.products.find(x => x.id === pid), q = parseFloat(v), line = cart.find(i => i.pid === pid);
  if (isNaN(q) || q <= 0) { cart = cart.filter(i => i.pid !== pid); }
  else if (q > p.stock) { line.qty = p.stock; toast('Only ' + p.stock + ' in stock / सिर्फ ' + p.stock + ' बचे हैं', 'err'); }
  else line.qty = q;
  render();
}
function saveBill() {
  if (!cart.length) return toast('Add at least one product / कम से कम एक प्रोडक्ट जोड़ें', 'err');
  for (const i of cart) { const p = db.products.find(x => x.id === i.pid); if (!p || i.qty <= 0 || i.qty > p.stock) return toast('Not enough stock / स्टॉक कम है', 'err'); }
  if (bill.method === 'Udhaar' && !bill.cust) return toast('Select a customer for Udhaar / उधार के लिए ग्राहक चुनें', 'err');
  if ((+bill.disc || 0) > calc().sub) return toast('Discount is more than subtotal / छूट ज़्यादा है', 'err');
  const c = calc(), cu = db.customers.find(x => x.id === bill.cust);
  db.inv++;
  const b = {
    id: uid(), no: 'INV-' + String(db.inv).padStart(5, '0'), date: new Date().toISOString(), cid: bill.cust, cname: cu ? cu.name : '', cmob: cu ? cu.mobile : '',
    items: cart.map(i => { const p = db.products.find(x => x.id === i.pid); return { pid: p.id, name: p.name, qty: i.qty, price: p.price, cost: p.cost }; }),
    sub: c.sub, disc: c.disc, gstPct: +bill.gst || 0, gst: c.gst, total: c.total, method: bill.method
  };
  b.items.forEach(i => { const p = db.products.find(x => x.id === i.pid); p.stock = r2(p.stock - i.qty); }); // reduce stock
  if (b.method === 'Udhaar') db.ledger.push({ id: uid(), cid: b.cid, type: 'credit', amt: b.total, date: b.date, note: b.no });
  db.bills.push(b); save();
  cart = []; bill = { cust: '', disc: 0, gst: 0, method: 'Cash' };
  render(); showBill(b.id); toast('Bill saved ✓', 'ok');
}

/* ---------- Invoice: view, print/PDF, WhatsApp ---------- */
function invHTML(b) {
  const s = db.shop;
  return `<div class="inv">${s.logo ? `<img class="logo" src="${s.logo}">` : ''}<h2>${esc(s.name)}</h2><div style="text-align:center">${esc(s.addr)} ${s.mobile ? '📞 ' + esc(s.mobile) : ''}${s.gst ? '<br>GSTIN: ' + esc(s.gst) : ''}</div><hr>
  <div>Invoice: <b>${b.no}</b> · ${fd(b.date)}<br>Customer: ${esc(b.cname || 'Walk-in')} ${esc(b.cmob)}</div>
  <table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amt</th></tr>${b.items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.price * i.qty)}</td></tr>`).join('')}</table>
  <div class="tot"><span>Subtotal</span><span>${money(b.sub)}</span></div><div class="tot"><span>Discount</span><span>− ${money(b.disc)}</span></div><div class="tot"><span>GST ${b.gstPct}%</span><span>${money(b.gst)}</span></div>
  <div class="tot big"><span>Grand Total</span><span>${money(b.total)}</span></div><div class="tot"><span>Payment</span><span>${b.method}</span></div><p style="text-align:center;margin-top:8px">Thank you! धन्यवाद!</p></div>`;
}
function showBill(id) {
  const b = db.bills.find(x => x.id === id); if (!b) return;
  modal(b.no, invHTML(b), [{ t: '🖨️ ' + t('print'), c: '', f: () => { printBill(id); return false; } }, { t: '💬 ' + t('wa'), c: 'green', f: () => { shareWA(id); return false; } }]);
}
function printBill(id) {
  $('#print').innerHTML = invHTML(db.bills.find(x => x.id === id));
  toast('Choose "Save as PDF" in the print window to get a PDF', 'ok');
  setTimeout(() => window.print(), 300);
}
// WhatsApp: opens a chat with the bill as TEXT. A PDF is NOT attached automatically.
function waText(b) {
  const s = db.shop;
  return [`*${s.name}*`, s.addr, s.mobile ? 'Ph: ' + s.mobile : '', s.gst ? 'GSTIN: ' + s.gst : '', '', `Invoice: ${b.no}`, `Date: ${fd(b.date)}`,
    `Customer: ${b.cname || 'Walk-in'}${b.cmob ? ' (' + b.cmob + ')' : ''}`, '', ...b.items.map(i => `${i.name} - ${i.qty} x ${money(i.price)} = ${money(i.price * i.qty)}`), '',
    `Subtotal: ${money(b.sub)}`, `Discount: ${money(b.disc)}`, `GST ${b.gstPct}%: ${money(b.gst)}`, `*Grand Total: ${money(b.total)}*`, `Payment: ${b.method}`, '', 'Thank you! धन्यवाद!'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
}
function shareWA(id) {
  const b = db.bills.find(x => x.id === id); let m = (b.cmob || '').replace(/\D/g, '');
  if (m.length === 10) m = '91' + m;
  window.open('https://wa.me/' + m + '?text=' + encodeURIComponent(waText(b)), '_blank');
}
V.bills = () => searchBox() + '<div class="card" id="list"></div>';
L.bills = () => {
  const q = val('q').toLowerCase();
  const l = [...db.bills].reverse().filter(b => (b.no + b.cname + b.cmob).toLowerCase().includes(q));
  $('#list').innerHTML = l.length ? l.map(b => `<div class="row" onclick="showBill('${b.id}')"><div>${b.no}<small>${esc(b.cname || t('walkin'))} · ${fd(b.date)}</small></div><div style="text-align:right"><b>${money(b.total)}</b><small>${b.method}</small></div></div>`).join('') : `<div class="empty">${t('notxn')}</div>`;
};

/* ---------- Udhaar ---------- */
V.udh = () => `<div class="stat r" style="margin-bottom:10px"><small>${t('outst')}</small><b>${money(totalUdhaar())}</b></div><button class="btn green" onclick="udhForm()">+ ${t('add')} ${t('udh')}</button><div style="height:10px"></div><div class="card" id="list"></div>`;
function udhStatus(cid) {
  const b = balance(cid), paid = db.ledger.some(l => l.cid === cid && l.type === 'payment');
  return b <= 0 ? ['paid', 'b-g'] : paid ? ['partial', 'b-a'] : ['pending', 'b-r'];
}
L.udh = () => {
  const l = db.customers.filter(c => db.ledger.some(x => x.cid === c.id));
  $('#list').innerHTML = l.length ? l.map(c => { const b = balance(c.id), s = udhStatus(c.id); return `<div class="row"><div><b>${esc(c.name)}</b><small>${esc(c.mobile)}</small><span class="badge ${s[1]}">${t(s[0])}</span></div>
    <div style="text-align:right"><b>${money(b)}</b><div class="acts" style="margin-top:6px;justify-content:flex-end"><button class="btn light sm" onclick="udhHist('${c.id}')">${t('hist')}</button>${b > 0 ? `<button class="btn green sm" onclick="payForm('${c.id}')">${t('paynow')}</button>` : ''}</div></div></div>`; }).join('') : `<div class="empty">${t('none')}</div>`;
};
function udhForm() {
  if (!db.customers.length) return toast('Add a customer first / पहले ग्राहक जोड़ें', 'err');
  modal(t('add') + ' ' + t('udh'), `<label>${t('cust')}</label><select id="f_c">${db.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><label>${t('amount')}</label><input id="f_a" type="number" min="0" step="any"><label>${t('note')}</label><input id="f_n">`, [{ t: t('save'), c: 'green', f: saveUdh }]);
}
function saveUdh() {
  const a = r2(num('f_a'));
  if (isNaN(a) || a <= 0) return bad('Enter an amount above 0 / रकम 0 से ज़्यादा हो');
  db.ledger.push({ id: uid(), cid: $('#f_c').value, type: 'credit', amt: a, date: new Date().toISOString(), note: val('f_n') || 'Manual' });
  save(); render(); toast('Saved ✓', 'ok');
}
function payForm(cid) {
  modal(custName(cid), `<p>${t('pending')}: <b>${money(balance(cid))}</b></p><label>${t('amount')}</label><input id="f_a" type="number" min="0" step="any"><button class="btn light sm" style="margin-top:6px" onclick="$('#f_a').value=${balance(cid)}">${t('full')}</button><label>${t('note')}</label><input id="f_n" placeholder="Cash / UPI">`, [{ t: t('save'), c: 'green', f: () => savePay(cid) }]);
}
function savePay(cid) {
  const a = r2(num('f_a')), bal = balance(cid);
  if (isNaN(a) || a <= 0) return bad('Enter an amount above 0 / रकम 0 से ज़्यादा हो');
  if (a > bal) return bad('Amount is more than pending ' + money(bal) + ' / रकम बकाया से ज़्यादा है');
  db.ledger.push({ id: uid(), cid, type: 'payment', amt: a, date: new Date().toISOString(), note: val('f_n') });
  save(); render(); toast('Payment recorded ✓', 'ok');
}
function udhHist(cid) {
  const l = db.ledger.filter(x => x.cid === cid).sort((a, b) => new Date(b.date) - new Date(a.date));
  modal(custName(cid), `<p>${t('pending')}: <b>${money(balance(cid))}</b></p>` + l.map(x => `<div class="row"><div>${x.type === 'credit' ? '➕ Udhaar' : '✅ Payment'}<small>${fd(x.date)} ${esc(x.note)}</small></div><b style="color:${x.type === 'credit' ? '#dc2626' : '#16a34a'}">${money(x.amt)}</b></div>`).join(''), []);
}

/* ---------- Reports ---------- */
function setRange(kind) {
  const n = new Date(), s = new Date(n);
  if (kind === 'week') s.setDate(n.getDate() - 6); else if (kind === 'month') s.setDate(1); else if (kind === 'year') { s.setMonth(0); s.setDate(1); }
  rep = { from: dk(s), to: dk(n) }; render();
}
V.rep = () => {
  if (!rep.from) { const n = new Date(); rep = { from: dk(new Date(n.getFullYear(), n.getMonth(), 1)), to: dk(n) }; }
  return `<div class="card"><div class="acts" style="margin:0 0 6px">${['today', 'week', 'month', 'year'].map(k => `<button class="btn light sm" onclick="setRange('${k}')">${t(k)}</button>`).join('')}</div>
  <div class="two"><div><label>${t('from')}</label><input type="date" id="r_f" value="${rep.from}" onchange="rep.from=this.value;render()"></div><div><label>${t('to')}</label><input type="date" id="r_t" value="${rep.to}" onchange="rep.to=this.value;render()"></div></div></div><div id="rbody"></div>`;
};
L.rep = () => {
  const bs = db.bills.filter(b => dk(b.date) >= rep.from && dk(b.date) <= rep.to);
  const rev = r2(bs.reduce((s, b) => s + b.total, 0)), cost = r2(bs.reduce((s, b) => s + b.items.reduce((x, i) => x + i.cost * i.qty, 0), 0));
  const disc = r2(bs.reduce((s, b) => s + b.disc, 0)), prof = r2(bs.reduce((s, b) => s + billProfit(b), 0));
  const best = {}; bs.forEach(b => b.items.forEach(i => { best[i.name] = best[i.name] || { q: 0, a: 0 }; best[i.name].q += i.qty; best[i.name].a += i.price * i.qty; }));
  const top = Object.entries(best).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  // Chart: sales per day (or per month if the range is long)
  const monthly = (new Date(rep.to) - new Date(rep.from)) / 864e5 > 62, g = {};
  bs.forEach(b => { const k = dk(b.date).slice(0, monthly ? 7 : 10); g[k] = (g[k] || 0) + b.total; });
  const keys = Object.keys(g).sort(), mx = Math.max(1, ...keys.map(k => g[k]));
  $('#rbody').innerHTML = `<div class="grid"><div class="stat g"><small>${t('revenue')}</small><b>${money(rev)}</b></div><div class="stat"><small>${t('pcost')}</small><b>${money(cost)}</b></div><div class="stat g"><small>${t('profit')}</small><b>${money(prof)}</b></div>
  <div class="stat a"><small>${t('discounts')}</small><b>${money(disc)}</b></div><div class="stat r"><small>${t('tudh')}</small><b>${money(totalUdhaar())}</b></div><div class="stat"><small>${t('bills')}</small><b>${bs.length}</b></div></div>
  <div class="card"><h2>${t('sales')}</h2>${keys.length ? `<div class="bars" style="margin-bottom:22px">${keys.map(k => `<div class="bar" style="height:${Math.max(4, g[k] / mx * 100)}%" title="${money(g[k])}"><span>${k.slice(monthly ? 2 : 5)}</span></div>`).join('')}</div>` : `<div class="empty">${t('notxn')}</div>`}</div>
  <div class="card"><h2>${t('best')}</h2>${top.length ? top.map(([n, v]) => `<div class="row"><div>${esc(n)}</div><div style="text-align:right"><b>${v.q}</b> ${t('qty')}<small>${money(v.a)}</small></div></div>`).join('') : `<div class="empty">${t('notxn')}</div>`}</div>
  <button class="btn light" onclick="exportCSV('bills',true)">⬇️ CSV</button>`;
};

/* ---------- Settings, Backup, Export ---------- */
V.set = () => { const s = db.shop; return `<div class="card"><label>${t('shop')} *</label><input id="s_n" value="${esc(s.name)}"><label>${t('addr')}</label><input id="s_a" value="${esc(s.addr)}">
  <div class="two"><div><label>${t('mobile')}</label><input id="s_m" type="tel" maxlength="10" value="${esc(s.mobile)}"></div><div><label>${t('gstno')}</label><input id="s_g" maxlength="15" value="${esc(s.gst)}"></div></div>
  <label>${t('logo')}</label>${s.logo ? `<img src="${s.logo}" style="max-height:60px;display:block;margin-bottom:6px">` : ''}<input type="file" accept="image/*" onchange="setLogo(this)">
  <div class="acts"><button class="btn green" onclick="saveShop()">${t('save')}</button>${s.logo ? `<button class="btn light" onclick="db.shop.logo='';save();render()">${t('del')} ${t('logo')}</button>` : ''}</div></div>
  <div class="card"><h2>💾 Backup / Export</h2><div class="acts" style="margin:0"><button class="btn" onclick="backup()">${t('bkp')}</button><button class="btn light" onclick="$('#rf').click()">${t('rst')}</button>
  <button class="btn light" onclick="exportCSV('products')">CSV ${t('prod')}</button><button class="btn light" onclick="exportCSV('customers')">CSV ${t('cust')}</button><button class="btn light" onclick="exportCSV('bills')">CSV ${t('bills')}</button></div>
  <input type="file" id="rf" accept=".json" style="display:none" onchange="restore(this)"></div>
  <div class="card"><button class="btn red" onclick="resetAll()">⚠️ Delete all data / सारा डेटा मिटाएं</button></div>`; };
function saveShop() {
  const o = { name: val('s_n'), addr: val('s_a'), mobile: val('s_m'), gst: val('s_g').toUpperCase() };
  if (!o.name) return toast('Shop name is required / दुकान का नाम ज़रूरी है', 'err');
  if (o.mobile && !/^\d{10}$/.test(o.mobile)) return toast('Mobile must be 10 digits / मोबाइल 10 अंक का हो', 'err');
  if (o.gst && !/^[0-9A-Z]{15}$/.test(o.gst)) return toast('GST number must be 15 characters / GST नंबर 15 अक्षर का हो', 'err');
  Object.assign(db.shop, o); save(); render(); toast('Saved ✓', 'ok');
}
function setLogo(inp) {
  const f = inp.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = () => { // shrink to keep storage small
    const k = Math.min(1, 200 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k;
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); db.shop.logo = cv.toDataURL('image/png'); save(); render(); }; im.onerror = () => toast('Not a valid image', 'err'); im.src = rd.result; };
  rd.readAsDataURL(f);
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
const backup = () => { download('dukaanpro-backup-' + dk(new Date()) + '.json', JSON.stringify(db), 'application/json'); toast('Backup downloaded ✓', 'ok'); };
function restore(inp) {
  const f = inp.files[0]; if (!f) return; const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d.shop || !Array.isArray(d.products) || !Array.isArray(d.customers) || !Array.isArray(d.bills) || !Array.isArray(d.ledger)) throw 0;
      ask('Replace all current data with this backup? / मौजूदा डेटा बदलें?', () => { db = Object.assign(blank(), d); save(); render(); toast('Restored ✓', 'ok'); });
    } catch (e) { toast('Invalid backup file / गलत बैकअप फ़ाइल', 'err'); }
  };
  rd.readAsText(f); inp.value = '';
}
function exportCSV(what, ranged) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  let rows;
  if (what === 'products') rows = [['Name', 'SKU', 'Barcode', 'Category', 'Cost', 'Price', 'Stock', 'LowAt'], ...db.products.map(p => [p.name, p.sku, p.barcode, p.cat, p.cost, p.price, p.stock, p.low])];
  else if (what === 'customers') rows = [['Name', 'Mobile', 'Address', 'Udhaar'], ...db.customers.map(c => [c.name, c.mobile, c.addr, balance(c.id)])];
  else rows = [['Invoice', 'Date', 'Customer', 'Subtotal', 'Discount', 'GST', 'Total', 'Payment', 'Profit'], ...db.bills.filter(b => !ranged || (dk(b.date) >= rep.from && dk(b.date) <= rep.to)).map(b => [b.no, dk(b.date), b.cname, b.sub, b.disc, b.gst, b.total, b.method, billProfit(b)])];
  download('dukaanpro-' + what + '.csv', '\ufeff' + rows.map(r => r.map(q).join(',')).join('\n'), 'text/csv');
}
const resetAll = () => ask('Delete ALL data? This cannot be undone. / सारा डेटा मिट जाएगा।', () => { db = blank(); save(); cart = []; render(); });

/* ---------- Start ---------- */
load(); render();

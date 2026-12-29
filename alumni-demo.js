// 校友會社團補助示意網站：社團端（alumni-club.html）與校友會端（alumni-hq.html）共用。
// 兩個網頁用瀏覽器的 localStorage 共用同一份假資料，所以社團端送件後，校友會端就看得到。
// 全部是假資料；不會傳到任何伺服器。
(function () {
  "use strict";
  var SIDE = window.SIDE === "hq" ? "hq" : "club", KEY = "alumniExpenseDemoV2", YEAR = 2026, HOME = "登山社";
  var GROUPS = [
    ["樂動組", ["九九社", "天使隊", "Lady Golf", "自行車社", "重機社", "籃球社", "壁球社", "匹克球社"]],
    ["樂活組", ["登山社", "露營社", "玩水社", "龍舟社", "太極拳社", "羽球社", "壘球社", "桌球社", "保齡球社"]],
    ["品味生活組", ["攝影社", "品酒社", "玩樂社", "寵愛社", "書法社", "合唱團", "星星社"]],
    ["終身學習組", ["華山論劍社", "學姐社", "投資理財社", "書顏社", "生醫平台社", "政保社"]],
    ["海外交流組", ["上海分舵", "華南分舵"]]
  ];
  var LIFE = {}, nClub = 0;
  GROUPS.forEach(function (g) { g[1].forEach(function (c) { LIFE[c] = 18 + (nClub * 7) % 45; nClub++; }); });
  var TYPES = {
    ops: { name: "社團經營補助", unit: 500, cap: 30000, rule: "每位終身或贊助會員社員 500 元，每社每年上限 3 萬元", needs: ["發票或收據", "最新年度幹部及社員名冊", "年度計畫、預算與收支報告"] },
    social: { name: "聯誼補助", unit: 250, cap: 15000, once: true, rule: "每位終身或贊助會員社員 250 元，每社每年一次，上限 1.5 萬元", needs: ["發票或收據", "社員名冊", "活動企劃書", "活動照片"] },
    project: { name: "專案補助", rule: "須已編入年度預算，並經三月會員大會追認；金額以核定預算為上限", needs: ["發票或收據", "參與社員名冊", "活動企劃書或比賽宣傳文宣", "活動照片 2 張"] },
    donation: { name: "指定捐款", fee: 0.05, rule: "依學長姐指定捐給社團的金額，扣 5% 行政費後核銷", needs: ["發票或收據", "活動說明"] }
  };
  var PROJECTS = [
    { club: "龍舟社", name: "全國 EMBA 龍舟錦標賽", amount: 30000 },
    { club: "壘球社", name: "全國 EMBA 壘球賽", amount: 30000 },
    { club: "合唱團", name: "年度公演", amount: 20000 },
    { club: "登山社", name: "百岳挑戰專案", amount: 25000 }
  ];
  var DONATIONS = [
    { club: "登山社", name: "學長姐指定捐款（登山社）", amount: 50000 },
    { club: "合唱團", name: "學長姐指定捐款（合唱團）", amount: 80000 }
  ];
  var ROLES = [
    { id: "req", name: "請款人（社員或幹部）", who: "李小華", side: "club" },
    { id: "fin", name: "社團財務長", who: "王小美", side: "club" },
    { id: "lead", name: "社長", who: "陳大明", side: "club" },
    { id: "sec", name: "校友會秘書", who: "林秘書", side: "hq" },
    { id: "cashier", name: "校友會出納", who: "張出納", side: "hq" },
    { id: "acct", name: "校友會會計", who: "李會計", side: "hq" },
    { id: "sg", name: "校友會秘書長", who: "周秘書長", side: "hq" },
    { id: "chair", name: "校友會理事長", who: "吳理事長", side: "hq" }
  ];
  var FLOW = [
    { st: "fin", label: "財務長複核", role: "fin", act: "複核無誤，送社長", wait: "社團內：待財務長複核" },
    { st: "lead", label: "社長簽核", role: "lead", act: "同意，送交校友會", wait: "社團內：待社長簽核" },
    { st: "sec", label: "秘書初審", role: "sec", act: "資料與單據無誤，送簽", wait: "校友會：待秘書初審" },
    { st: "cashier", label: "出納", role: "cashier", act: "同意", wait: "校友會：待出納簽核" },
    { st: "acct", label: "會計", role: "acct", act: "同意", wait: "校友會：待會計簽核" },
    { st: "sg", label: "秘書長", role: "sg", act: "同意", wait: "校友會：待秘書長簽核" },
    { st: "chair", label: "理事長", role: "chair", act: "核准", wait: "校友會：待理事長簽核" },
    { st: "paper", label: "收紙本正本", role: "sec", act: "確認已收到紙本正本", wait: "已核准，待社團寄紙本正本", noReturn: true },
    { st: "pay", label: "撥款", role: "cashier", act: "登錄已撥款", wait: "已收紙本，待出納撥款", noReturn: true }
  ];
  var ROLE = {}, STEP = {};
  ROLES.forEach(function (r) { ROLE[r.id] = r; });
  FLOW.forEach(function (f, i) { f.i = i; STEP[f.st] = f; });

  var S = { user: false, role: "", tab: "todo", open: null, apps: [], seq: 0, draft: null, ret: false };
  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) { return "NT$ " + Math.round(n || 0).toLocaleString("en-US"); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function stamp(d) { d = d || new Date(); return ymd(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function sum(a) { return a.items.reduce(function (t, x) { return t + (Number(x.amt) || 0); }, 0); }
  function passed(a) { return a.status === "paper" || a.status === "pay" || a.status === "done"; }
  function person(club, role) { if (club === HOME) return ROLE[role].who; return club + (role === "req" ? "社員" : role === "fin" ? "財務" : "社長"); }
  function who() { return ROLE[S.role].who; }
  function byNo(no) { return S.apps.filter(function (x) { return x.no === no; })[0]; }
  function used(club, type, skip) {
    var ok = 0, ing = 0;
    S.apps.forEach(function (a) { if (a === skip || a.club !== club || a.type !== type || a.status === "returned") return; if (passed(a)) ok += a.grant; else ing += a.grant; });
    return { ok: ok, ing: ing };
  }
  // 依規則算出這張單最多可以補助多少
  function calc(a, skip) {
    var T = TYPES[a.type], total = sum(a), lines = [], limit = 0, u = used(a.club, a.type, skip);
    if (a.type === "ops" || a.type === "social") {
      var n = Number(a.life) || 0, byHead = n * T.unit, remain = Math.max(0, T.cap - u.ok - u.ing);
      lines.push(["依人數", n + " 位 × " + T.unit + " 元 ＝ " + money(byHead)]);
      lines.push(["年度上限", money(T.cap) + "，今年已核定 " + money(u.ok) + "、簽核中 " + money(u.ing) + "，還可申請 " + money(remain)]);
      limit = Math.min(byHead, remain);
      if (T.once && u.ok + u.ing > 0) { limit = 0; lines.push(["每年一次", "<span class='warn'>聯誼補助每社每年一次，今年已經申請過，不能再申請</span>"]); }
    } else if (a.type === "project") {
      var p = PROJECTS.filter(function (x) { return x.club === a.club && x.name === a.ref; })[0];
      if (!p) lines.push(["年度預算", "<span class='warn'>這個社團今年沒有列入預算的專案，不能申請專案補助</span>"]);
      else { limit = Math.max(0, p.amount - u.ok - u.ing); lines.push(["年度預算", esc(p.name) + " 核定 " + money(p.amount) + "，已核定 " + money(u.ok) + "、簽核中 " + money(u.ing) + "，還可申請 " + money(limit)]); }
    } else {
      var d = DONATIONS.filter(function (x) { return x.club === a.club && x.name === a.ref; })[0];
      if (!d) lines.push(["指定捐款", "<span class='warn'>這個社團目前沒有指定捐款</span>"]);
      else { var net = d.amount * (1 - T.fee); limit = Math.max(0, net - u.ok - u.ing); lines.push(["指定捐款", money(d.amount) + " 扣 5% 行政費 ＝ " + money(net) + "，已核銷 " + money(u.ok) + "、簽核中 " + money(u.ing) + "，還可核銷 " + money(limit)]); }
    }
    lines.push(["單據合計", money(total)]);
    return { limit: limit, total: total, grant: Math.min(total, limit), lines: lines };
  }
  function deadline(a) {
    if (!a.date) return null;
    var d = new Date(a.date + "T00:00:00"), cut = new Date(d.getFullYear(), 10, 30), dl = cut;
    if (d > cut) { dl = new Date(d); dl.setMonth(dl.getMonth() + 1); }
    return dl;
  }
  // 比照戈22：每月 5、20 日撥款，送件後至少留 14 天簽核與寄紙本
  function batch(t) {
    var d = new Date(t.getTime() + 14 * 864e5), y = d.getFullYear(), m = d.getMonth(), c = [new Date(y, m, 5), new Date(y, m, 20), new Date(y, m + 1, 5)];
    for (var i = 0; i < c.length; i++) if (c[i] >= new Date(y, m, d.getDate())) return ymd(c[i]);
    return ymd(c[2]);
  }
  function seed(club, type, title, date, life, items, status, ref, note) {
    var a = { no: "", club: club, type: type, title: title, date: date, life: life, items: items, ref: ref || "", files: TYPES[type].needs.slice(), status: status, log: [], applicant: person(club, "req"), payee: person(club, "fin"), sent: false };
    S.seq++; a.no = "A" + YEAR + "-" + ("00" + S.seq).slice(-3);
    a.grant = calc(a, a).grant;
    var t = new Date(new Date(date + "T09:30:00").getTime() + 9 * 864e5), end = status === "done" ? FLOW.length : status === "returned" ? 3 : STEP[status].i;
    a.batch = batch(t);
    a.log.push({ who: a.applicant, role: "請款人", act: "送出報銷單", t: stamp(t) });
    for (var i = 0; i < end; i++) {
      t = new Date(t.getTime() + 26 * 3600e3);
      var f = FLOW[i], w = ROLE[f.role].side === "club" ? person(club, f.role) : ROLE[f.role].who;
      if (status === "returned" && i === 2) a.log.push({ who: w, role: ROLE[f.role].name, act: "退回補件", t: stamp(t), note: note });
      else a.log.push({ who: w, role: ROLE[f.role].name, act: f.act, t: stamp(t), st: f.st });
      if (f.st === "lead") a.sent = true;
    }
    S.apps.push(a);
  }
  function init() {
    S.apps = []; S.seq = 0;
    seed("登山社", "ops", "上半年例行登山活動", "2026-06-20", LIFE["登山社"], [{ d: "遊覽車車資", amt: 12000 }, { d: "保險費", amt: 4200 }], "done");
    seed("登山社", "social", "登山社 × 攝影社 合歡山聯誼", "2026-12-12", LIFE["登山社"], [{ d: "餐費", amt: 9800 }, { d: "場地費", amt: 3000 }], "fin");
    seed("登山社", "project", "百岳挑戰專案", "2026-12-05", 0, [{ d: "嚮導費", amt: 18000 }, { d: "保險費", amt: 8000 }], "lead", "百岳挑戰專案");
    seed("羽球社", "ops", "年度場地租借", "2026-11-08", LIFE["羽球社"], [{ d: "球場租金", amt: 18000 }, { d: "羽球", amt: 3600 }], "sec");
    seed("品酒社", "social", "品酒社 × 玩樂社 年終聯誼", "2026-12-05", LIFE["品酒社"], [{ d: "餐費", amt: 16500 }], "cashier");
    seed("合唱團", "project", "年度公演", "2026-11-22", 0, [{ d: "場地租金", amt: 15000 }, { d: "鋼琴伴奏", amt: 6000 }], "acct", "年度公演");
    seed("自行車社", "ops", "環島訓練補給", "2026-10-17", LIFE["自行車社"], [{ d: "補給品", amt: 8600 }, { d: "保險費", amt: 5400 }], "sg");
    seed("龍舟社", "project", "全國 EMBA 龍舟錦標賽", "2026-06-06", 0, [{ d: "報名費", amt: 20000 }, { d: "隊服", amt: 14000 }], "chair", "全國 EMBA 龍舟錦標賽");
    seed("壘球社", "project", "全國 EMBA 壘球賽", "2026-10-24", 0, [{ d: "報名費", amt: 18000 }, { d: "交通費", amt: 13500 }], "paper", "全國 EMBA 壘球賽");
    seed("攝影社", "ops", "外拍活動與攝影展", "2026-09-13", LIFE["攝影社"], [{ d: "展場佈置", amt: 11000 }, { d: "輸出費", amt: 7200 }], "pay");
    seed("登山社", "donation", "年度裝備添購", "2026-11-28", 0, [{ d: "無線電 6 支", amt: 21000 }], "returned", "學長姐指定捐款（登山社）", "收據抬頭有誤，請廠商重開抬頭為「社團法人中華民國政大經營管理協會」");
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ apps: S.apps, seq: S.seq })); } catch (e) { /* 存不了就只留在這一頁 */ } }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && d.apps && d.apps.length) { S.apps = d.apps; S.seq = d.seq; return true; } } catch (e) { /* 壞掉就重建 */ }
    init(); save(); return false;
  }
  function mine(a) {
    if (SIDE === "club") { if (a.club !== HOME) return false; if (S.role === "req") return a.status === "returned"; }
    return !!STEP[a.status] && STEP[a.status].role === S.role;
  }
  function visible() { return S.apps.filter(function (a) { return SIDE === "club" ? a.club === HOME : a.sent; }); }
  function stText(a) {
    if (a.status === "done") return ["已撥款", "ok"];
    if (a.status === "returned") return ["已退回，待請款人補件", "bad"];
    return [STEP[a.status].wait, passed(a) ? "go" : ""];
  }
  function toast(m) { var t = $("toast"); t.innerHTML = "<div class='toast'>" + esc(m) + "</div>"; clearTimeout(toast.h); toast.h = setTimeout(function () { t.innerHTML = ""; }, 3200); }

  function loginHtml() {
    var club = SIDE === "club";
    return "<h2>登入</h2><div class='card'><p>正式版用 LINE 登入。系統依校友會的幹部名單認出你是誰、屬於哪個社團、擔任什麼職務，<b>登入後直接看到自己該處理的事，不用自己選身分</b>。</p><p><button type='button' class='btn line' disabled>用 LINE 登入（正式版）</button></p></div>" +
      "<h2>示意版請選一個帳號登入</h2><div class='card'><h3 style='margin-top:0'><span class='side " + SIDE + "'>" + (club ? "社團端" : "校友會端") + "</span>" + (club ? HOME + " 的社員與幹部" : "秘書處與理監事") + "</h3><p class='muted'>" + (club ? "只看得到自己社團的資料。建議順序：請款人填單 → 社團財務長複核 → 社長簽核。社長簽完，這張單就送到校友會端。" : "看得到所有社團送來的申請單。建議順序：秘書初審 → 出納 → 會計 → 秘書長 → 理事長 → 秘書收紙本 → 出納撥款。") + "</p><div class='acct'>" +
      ROLES.filter(function (x) { return x.side === SIDE; }).map(function (x) { return "<button type='button' data-login='" + x.id + "'><b>" + esc(x.who) + "</b><span>" + esc(club ? HOME + " " + x.name : x.name) + "</span></button>"; }).join("") + "</div></div>";
  }
  function renderBar() {
    var bar = $("bar");
    bar.style.display = S.user ? "" : "none";
    if (!S.user) { $("tabs").innerHTML = ""; return; }
    var r = ROLE[S.role], club = SIDE === "club";
    bar.className = "bar " + SIDE;
    bar.innerHTML = "<div class='me'><span class='side " + SIDE + "'>" + (club ? "社團端" : "校友會端") + "</span><b>" + esc(r.who) + "</b><br>" + esc(club ? HOME + " " + r.name : r.name) + "</div><button type='button' class='btn ghost sm' data-act='logout'>登出，換一個帳號</button>";
    var n = S.apps.filter(mine).length, tabs = [["todo", "待我處理" + (n ? "<span class='n'>" + n + "</span>" : "")], ["all", club ? "本社報銷單" : "社團送來的申請單"]];
    if (S.role === "req" || S.role === "fin") tabs.push(["new", "＋ 填報銷單"]);
    if (!club) tabs.push(["pay", "撥款清單"]);
    tabs.push(["quota", club ? "本社額度" : "各社團額度"]);
    if (club) tabs.push(["ledger", "社團內帳務"]);
    tabs.push(["help", "流程說明"]);
    $("tabs").innerHTML = tabs.map(function (t) { return "<button type='button' class='tab" + (S.tab === t[0] && !S.open ? " on" : "") + "' data-tab='" + t[0] + "'>" + t[1] + "</button>"; }).join("");
  }
  function listHtml(L, empty) {
    if (!L.length) return "<div class='card muted'>" + empty + "</div>";
    return L.map(function (a) { var s = stText(a); return "<div class='card item' data-open='" + a.no + "'><div class='row'><span class='t'>" + esc(a.title) + "</span>" + (SIDE === "hq" && a.status === "sec" ? "<span class='newchip'>新送件</span>" : "") + "<span class='st " + s[1] + "'>" + s[0] + "</span><span class='amt'>" + money(a.grant) + "</span></div><div class='m'>" + esc(a.no) + "　" + esc(a.club) + "　" + TYPES[a.type].name + "　活動日 " + esc(a.date) + "　請款人 " + esc(a.applicant) + "</div></div>"; }).join("");
  }
  function stepsHtml(a) {
    var cur = a.status === "done" ? FLOW.length : a.status === "returned" ? -1 : STEP[a.status].i;
    function one(f) { return "<span class='step " + (f.i < cur ? "done" : f.i === cur ? "now" : "") + "'>" + f.label + "</span>"; }
    return "<div class='steps'><span class='side club'>社團端</span><span class='step done'>請款人送出</span>" + FLOW.slice(0, 2).map(one).join("") + "</div><div class='steps'><span class='side hq'>校友會端</span>" + FLOW.slice(2).map(one).join("") + "</div>";
  }
  function signHtml(a) {
    function at(st) { for (var i = a.log.length - 1; i >= 0; i--) { if (a.log[i].act === "退回補件" || a.log[i].act === "補件後重新送出") return null; if (a.log[i].st === st) return a.log[i]; } return null; }
    var cells = [["請款人", a.status === "returned" ? null : a.log[0]], ["社團財務長", at("fin")], ["社團負責人（社長）", at("lead")], ["校友會出納", at("cashier")], ["校友會會計", at("acct")], ["校友會秘書長", at("sg")], ["校友會理事長", at("chair")]];
    return "<div class='sign'>" + cells.map(function (c) { return "<div><b>" + c[0] + "</b>" + (c[1] ? "<i>" + esc(c[1].who) + "</i>" + esc(c[1].t) : "<span class='muted'>（尚未簽核）</span>") + "</div>"; }).join("") + "</div>";
  }
  function detailHtml(a) {
    var s = stText(a), c = calc(a, a), T = TYPES[a.type], f = STEP[a.status], dl = deadline(a), late = dl && new Date(a.log[0].t.replace(" ", "T")) > new Date(dl.getTime() + 864e5), act = "";
    if (mine(a) && f) {
      act = "<div class='card'><h3 style='margin-top:0'>輪到你處理</h3>" + (S.ret ? "<div class='field'><span>退回原因（請款人會看到）</span><textarea id='reason' placeholder='例：收據抬頭有誤，請重開'></textarea></div><div class='row'><button type='button' class='btn' data-act='ret2'>確認退回</button><button type='button' class='btn ghost' data-act='retx'>取消</button></div>"
        : "<div class='row'><button type='button' class='btn' data-act='ok'>" + f.act + "</button>" + (f.noReturn ? "" : "<button type='button' class='btn ghost' data-act='ret'>退回補件</button>") + "</div>" + (f.st === "lead" ? "<p class='muted'>社長簽核後，這張單會送到校友會端，校友會秘書馬上看得到。</p>" : f.st === "paper" ? "<p class='muted'>社團把報銷單與憑證正本郵寄到校友會後，由秘書在這裡回填。</p>" : f.st === "pay" ? "<p class='muted'>匯款後在這裡登錄，社團會看到「已撥款」，並記成社團的一筆收入。</p>" : "")) + "</div>";
    } else if (mine(a) && a.status === "returned") {
      act = "<div class='card'><h3 style='margin-top:0'>這張單被退回了</h3><p class='warn'>" + esc(a.log[a.log.length - 1].note || "") + "</p><p class='muted'>示意版不提供修改畫面，直接按下面的按鈕代表「已補件」。重新送出後會從財務長重新簽核，單號不變。</p><button type='button' class='btn' data-act='resend'>已補件，重新送出</button></div>";
    }
    return "<p><button type='button' class='btn ghost sm' data-act='back'>‹ 回清單</button></p>" +
      "<div class='card'><div class='row'><span style='font-size:19px;font-weight:700'>" + esc(a.title) + "</span><span class='st " + s[1] + "'>" + s[0] + "</span><span class='amt'>" + money(a.grant) + "</span></div><div class='muted'>" + esc(a.no) + "　" + esc(a.club) + "　" + T.name + "　活動日 " + esc(a.date) + "　請款人 " + esc(a.applicant) + "</div><div class='muted'>預計撥款梯次 " + esc(a.batch) + "（比照戈22 每月 5、20 日撥款，校友會的梯次待確認）</div>" + stepsHtml(a) + "</div>" + act +
      "<h2>系統檢查</h2><div class='calc'><div class='muted'>" + T.name + "：" + T.rule + "</div><table style='margin-top:6px'>" + c.lines.map(function (l) { return "<tr><td style='white-space:nowrap;width:90px'>" + l[0] + "</td><td>" + l[1] + "</td></tr>"; }).join("") +
      "<tr><td>申請期限</td><td>" + (dl ? (late ? "<span class='warn'>送件時已超過期限　</span>" : "<span class='chk'>期限內送件　</span>") + "期限 " + ymd(dl) : "—") + "</td></tr>" +
      "<tr><td>文件</td><td>" + T.needs.map(function (n) { return (a.files.indexOf(n) >= 0 ? "<span class='chk'>✓</span> " : "<span class='warn'>✗</span> ") + esc(n); }).join("　") + "</td></tr></table>" +
      "<p style='margin-bottom:0'>本次補助金額 <b class='big'>" + money(a.grant) + "</b>" + (c.total > a.grant ? "　<span class='muted'>單據合計超過可補助金額，超過的部分由社團自付</span>" : "") + "</p></div>" +
      "<h2>費用明細</h2><div class='scroll'><table><tr><th>項次</th><th>支出性質、品項</th><th class='r'>金額</th></tr>" + a.items.map(function (x, i) { return "<tr><td>" + (i + 1) + "</td><td>" + esc(x.d) + "</td><td class='r'>" + money(x.amt) + "</td></tr>"; }).join("") + "<tr><th colspan='2'>合計</th><th class='r'>" + money(c.total) + "</th></tr></table></div>" +
      "<p class='muted'>匯款帳戶：玉山銀行 ○○分行　帳號末四碼 1234　戶名 " + esc(a.payee) + "（補助款只匯給社團財務本人；完整帳號只有社團財務與校友會出納看得到）</p>" +
      "<h2>費用報銷單簽章欄</h2><p class='muted'>理事長核准後，系統把七個簽章套進校友會的費用報銷單，社團下載列印，連同憑證正本郵寄到校友會。</p>" + signHtml(a) +
      "<h2>簽核紀錄</h2><div class='scroll'><table><tr><th>時間</th><th>誰</th><th>動作</th></tr>" + a.log.map(function (l) { return "<tr><td style='white-space:nowrap'>" + esc(l.t) + "</td><td>" + esc(l.role) + "　" + esc(l.who) + "</td><td>" + esc(l.act) + (l.note ? "<div class='warn'>" + esc(l.note) + "</div>" : "") + "</td></tr>"; }).join("") + "</table></div>";
  }
  function newDraft() { return { club: HOME, type: "ops", title: "", date: "", life: LIFE[HOME], items: [{ d: "", amt: "" }, { d: "", amt: "" }], ref: "", files: [], applicant: who(), payee: person(HOME, "fin"), sent: false }; }
  function refs(d) { return (d.type === "project" ? PROJECTS : d.type === "donation" ? DONATIONS : []).filter(function (x) { return x.club === d.club; }); }
  function calcHtml(d) {
    var c = calc(d, null);
    return "<div class='muted'>" + TYPES[d.type].rule + "</div><table style='margin-top:6px'>" + c.lines.map(function (l) { return "<tr><td style='white-space:nowrap;width:90px'>" + l[0] + "</td><td>" + l[1] + "</td></tr>"; }).join("") + "</table><p style='margin-bottom:0'>本次可補助 <b class='big'>" + money(c.grant) + "</b></p>";
  }
  function formHtml() {
    var d = S.draft || (S.draft = newDraft()), T = TYPES[d.type], R = refs(d);
    if (R.length && !d.ref) d.ref = R[0].name;
    return "<h2>填報銷單</h2><p class='muted'>比照戈22 的報銷單：請款人填單、附憑證，送出後由社團財務長複核、社長簽核，再送到校友會。</p><div class='card'><div class='grid2'>" +
      "<div class='field'><span>社團</span><input type='text' value='" + esc(d.club) + "' disabled></div>" +
      "<div class='field'><span>請款人（登入後自動帶入）</span><input type='text' value='" + esc(d.applicant) + "' disabled></div>" +
      "<div class='field'><span>向校友會申請的補助種類</span><select data-f='type'>" + Object.keys(TYPES).map(function (k) { return "<option value='" + k + "'" + (k === d.type ? " selected" : "") + ">" + TYPES[k].name + "</option>"; }).join("") + "</select></div>" +
      (d.type === "ops" || d.type === "social" ? "<div class='field'><span>社員中的終身或贊助會員人數（正式版由系統帶出）</span><input type='number' min='0' data-f='life' value='" + esc(d.life) + "'></div>" : "<div class='field'><span>" + (d.type === "project" ? "年度預算中的專案" : "指定捐款") + "</span>" + (R.length ? "<select data-f='ref'>" + R.map(function (x) { return "<option" + (x.name === d.ref ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>" : "<input type='text' disabled value='（這個社團沒有可選的項目）'>") + "</div>") +
      "<div class='field'><span>活動或專案名稱</span><input type='text' data-f='title' value='" + esc(d.title) + "' placeholder='例：下半年例行活動'></div>" +
      "<div class='field'><span>活動日期</span><input type='date' data-f='date' value='" + esc(d.date) + "'></div>" +
      "</div><h3>費用明細（最多 5 筆）</h3>" + d.items.map(function (x, i) { return "<div class='row' style='margin:6px 0'><div style='flex:3 1 180px'><input type='text' data-i='" + i + "' data-k='d' value='" + esc(x.d) + "' placeholder='支出性質、品項'></div><div style='flex:1 1 110px'><input type='number' min='0' data-i='" + i + "' data-k='amt' value='" + esc(x.amt) + "' placeholder='金額'></div></div>"; }).join("") +
      (d.items.length < 5 ? "<button type='button' class='btn ghost sm' data-act='addrow'>＋ 新增一筆</button>" : "") +
      "<h3>憑證與附件（示意版用勾選代替上傳）</h3>" + T.needs.map(function (n) { return "<label style='display:block'><input type='checkbox' data-file='" + esc(n) + "'" + (d.files.indexOf(n) >= 0 ? " checked" : "") + "> " + esc(n) + "</label>"; }).join("") +
      "<h3>系統試算</h3><div class='calc' id='calc'>" + calcHtml(d) + "</div>" +
      "<p class='muted'>匯款帳戶：補助款匯給社團財務 " + esc(d.payee) + " 本人。發票或收據抬頭：社團法人中華民國政大經營管理協會。</p>" +
      "<button type='button' class='btn' data-act='submit'>送出，交給社團財務長複核</button></div>";
  }
  function quotaHtml() {
    var club = SIDE === "club";
    function meter(c, type) { var u = used(c, type), cap = TYPES[type].cap, w = Math.min(100, u.ok / cap * 100); return "<div class='meter' title='已核定＋簽核中'><i class='use' style='width:" + w + "%'></i><i class='ing' style='width:" + Math.min(100 - w, u.ing / cap * 100) + "%'></i></div><div class='muted'>" + money(u.ok) + (u.ing ? "＋簽核中 " + money(u.ing) : "") + " ／ " + money(cap) + "</div>"; }
    function other(c) { var u1 = used(c, "project"), u2 = used(c, "donation"), t = u1.ok + u1.ing + u2.ok + u2.ing; return t ? money(t) : "—"; }
    var G = club ? [["", [HOME]]] : GROUPS;
    return "<h2>" + YEAR + " 年度補助額度</h2><p class='muted'>深色是已核定，金色是簽核中（含還在社團內簽核的）。" + (club ? "" : "校友會一眼看到每個社團今年申請了多少、還剩多少。") + "</p>" + G.map(function (g) {
      return (g[0] ? "<h3>" + esc(g[0]) + "</h3>" : "") + "<div class='scroll'><table><tr><th>社團</th><th class='r'>終身會員</th><th>社團經營補助</th><th>聯誼補助</th><th class='r'>專案與指定捐款</th></tr>" + g[1].map(function (c) { return "<tr><td><b>" + esc(c) + "</b></td><td class='r'>" + LIFE[c] + "</td><td>" + meter(c, "ops") + "</td><td>" + meter(c, "social") + "</td><td class='r'>" + other(c) + "</td></tr>"; }).join("") + "</table></div>";
    }).join("");
  }
  function kpiHtml() {
    var ing = 0, ingN = 0, pay = 0, payN = 0, done = 0, doneN = 0, ret = 0;
    visible().forEach(function (a) { if (a.status === "returned") ret++; else if (a.status === "done") { done += a.grant; doneN++; } else if (a.status === "pay" || a.status === "paper") { pay += a.grant; payN++; } else { ing += a.grant; ingN++; } });
    return "<div class='kpis'><div class='kpi'><b>" + ingN + " 張</b><span>簽核中　" + money(ing) + "</span></div><div class='kpi'><b>" + payN + " 張</b><span>已核准待撥款　" + money(pay) + "</span></div><div class='kpi'><b>" + doneN + " 張</b><span>已撥款　" + money(done) + "</span></div><div class='kpi'><b>" + ret + " 張</b><span>退回社團補件中</span></div></div>";
  }
  function payHtml() {
    var L = S.apps.filter(function (a) { return a.status === "pay"; }), W = S.apps.filter(function (a) { return a.status === "paper"; }), t = L.reduce(function (x, a) { return x + a.grant; }, 0);
    return "<h2>撥款清單</h2><p class='muted'>已經核准、紙本正本也收到的申請單。出納照這張清單匯款，匯完到各張單裡登錄撥款。正式版可以匯出成銀行整批匯款的檔案，也可以匯出給會計入帳。</p>" +
      (L.length ? "<div class='scroll'><table><tr><th>單號</th><th>社團</th><th>種類</th><th>戶名</th><th class='r'>金額</th></tr>" + L.map(function (a) { return "<tr class='item' data-open='" + a.no + "'><td>" + esc(a.no) + "</td><td>" + esc(a.club) + "</td><td>" + TYPES[a.type].name + "</td><td>" + esc(a.payee) + "</td><td class='r'>" + money(a.grant) + "</td></tr>"; }).join("") + "<tr><th colspan='4'>本期合計　" + L.length + " 筆</th><th class='r'>" + money(t) + "</th></tr></table></div>" : "<div class='card muted'>目前沒有等待撥款的申請單。</div>") +
      (W.length ? "<h3>已核准，還在等紙本正本</h3>" + listHtml(W, "") : "");
  }
  function ledgerHtml() {
    var rows = [["2026-01-01", "期初餘額", 52000, 0], ["2026-03-15", "社費收入", 36000, 0], ["2026-06-20", "上半年例行登山活動（車資、保險）", 0, 16200], ["2026-11-28", "無線電 6 支", 0, 21000], ["2026-12-12", "合歡山聯誼（餐費、場地）", 0, 12800]], bal = 0;
    S.apps.forEach(function (a) { if (a.club === HOME && a.status === "done") rows.push([a.log[a.log.length - 1].t.slice(0, 10), "校友會撥款：" + TYPES[a.type].name + "（" + a.no + "）", a.grant, 0, 1]); });
    rows.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    return "<h2>" + esc(HOME) + " 的社團內帳務</h2><div class='card'><p>這一塊是<b>社團自己的帳</b>：社團的收入、支出與結餘。依社團管理辦法，社團收支由社團自行管理，校友會端看不到這裡的明細。</p><p>戈22 的 App 已經有這個功能（全隊收支）。校友會撥款後，會自動記成社團的一筆收入（下表標示「校友會撥款」的那幾列）。</p><p class='muted'>這是下一步的功能，要不要整合進來由校友會與各社團決定；示意版只放一張假的收支表。</p></div>" +
      "<div class='scroll'><table><tr><th>日期</th><th>項目</th><th class='r'>收入</th><th class='r'>支出</th><th class='r'>結餘</th></tr>" + rows.map(function (r) { bal += r[2] - r[3]; return "<tr><td style='white-space:nowrap'>" + r[0] + "</td><td>" + (r[4] ? "<b class='chk'>" + esc(r[1]) + "</b>" : esc(r[1])) + "</td><td class='r'>" + (r[2] ? money(r[2]) : "") + "</td><td class='r'>" + (r[3] ? money(r[3]) : "") + "</td><td class='r'>" + money(bal) + "</td></tr>"; }).join("") + "</table></div>";
  }
  function helpHtml() {
    var club = SIDE === "club";
    return "<h2>" + (club ? "社團端的流程" : "校友會端的流程") + "</h2><div class='card'>" + (club
      ? "<ol><li><b>請款人</b>（社員或幹部）填報銷單：選補助種類、填明細、附憑證。系統當場算出可補助金額與今年剩餘額度。</li><li><b>社團財務長</b>複核。</li><li><b>社長</b>簽核。簽完這張單就送到校友會端。</li><li>校友會審核期間，社團隨時看得到卡在哪一關；被退回時由請款人補件重送。</li><li>理事長核准後，下載已套好簽章的費用報銷單，連同憑證正本<b>郵寄到校友會</b>。</li><li>校友會撥款後，這裡顯示「已撥款」，並記成社團的一筆收入。</li></ol>"
      : "<ol><li>社長簽核後，申請單出現在「待我處理」與「社團送來的申請單」，標示<b>新送件</b>。</li><li><b>秘書</b>初審資料與單據，有問題直接退回並寫明原因。</li><li><b>出納、會計、秘書長、理事長</b>依序線上簽核。</li><li>社團把紙本正本寄到後，<b>秘書</b>回填已收到。</li><li><b>出納</b>照撥款清單匯款並登錄。</li></ol>") +
      "<p><a href='alumni-expense-demo.html'>看完整流程圖（社團端與校友會端）</a></p></div>" +
      "<h2>示意版沒有做的</h2><div class='card'><ul><li>真正的登入與通知（正式版用 LINE 登入，並用 LINE 或 Email 通知下一位）</li><li>真正的檔案上傳與費用報銷單下載</li><li>和會員資料、會計系統的對接</li><li>紙本正本仍保留，是否改收電子憑證要看會計師</li></ul><p class='muted'>假資料只存在你這台電腦的瀏覽器裡，社團端與校友會端共用同一份，所以一邊送件、另一邊就看得到。換一台電腦或換瀏覽器會看到各自的資料。補助規則依「社團管理辦法」第十版與 2026 專案補助申請說明填入；指定捐款扣 5% 行政費依秘書處的說明，細節待確認。人數、預算、金額、姓名都是假的。</p><button type='button' class='btn ghost sm' data-act='reset'>把假資料恢復原樣</button></div>";
  }
  function render() {
    renderBar();
    var m = $("main");
    if (!S.user) { m.innerHTML = loginHtml(); return; }
    var a = S.open && byNo(S.open), club = SIDE === "club";
    if (a) { m.innerHTML = detailHtml(a); return; }
    S.open = null;
    if (S.tab === "new" && S.role !== "req" && S.role !== "fin") S.tab = "todo";
    if (S.tab === "todo") m.innerHTML = "<h2>待我處理</h2>" + listHtml(S.apps.filter(mine), "目前沒有要你處理的單。可以登出，換別的帳號看看別人的畫面。") + (S.role === "req" ? "<p class='muted'>按「＋ 填報銷單」試填一張；送出後登出，用社團財務長、社長的帳號依序簽核。</p>" : "") + (S.role === "sec" ? "<p class='muted'>社團端的社長簽核後，新的申請單會出現在這裡。</p>" : "");
    else if (S.tab === "all") m.innerHTML = "<h2>" + (club ? esc(HOME) + " 的報銷單" : "社團送來的申請單") + "</h2>" + (club ? "" : kpiHtml()) + listHtml(visible(), "還沒有任何申請單。");
    else if (S.tab === "new") m.innerHTML = formHtml();
    else if (S.tab === "pay" && !club) m.innerHTML = payHtml();
    else if (S.tab === "ledger" && club) m.innerHTML = ledgerHtml();
    else if (S.tab === "quota") m.innerHTML = quotaHtml();
    else m.innerHTML = helpHtml();
  }
  $("bar").addEventListener("click", function (e) { if (!e.target.closest("[data-act=logout]")) return; S.user = false; S.open = null; S.draft = null; S.ret = false; render(); window.scrollTo(0, 0); });
  $("tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (!b) return; S.tab = b.getAttribute("data-tab"); S.open = null; S.ret = false; render(); window.scrollTo(0, 0); });
  var main = $("main");
  main.addEventListener("input", function (e) {
    var t = e.target, d = S.draft; if (!d) return;
    if (t.dataset.i != null) d.items[Number(t.dataset.i)][t.dataset.k] = t.value;
    else if (t.dataset.f === "title" || t.dataset.f === "date" || t.dataset.f === "life") d[t.dataset.f] = t.value;
    else return;
    $("calc").innerHTML = calcHtml(d);
  });
  main.addEventListener("change", function (e) {
    var t = e.target, d = S.draft; if (!d) return;
    if (t.dataset.f === "type") { d.type = t.value; d.ref = ""; d.files = []; render(); }
    else if (t.dataset.f === "ref") { d.ref = t.value; $("calc").innerHTML = calcHtml(d); }
    else if (t.dataset.file) { var i = d.files.indexOf(t.dataset.file); if (t.checked && i < 0) d.files.push(t.dataset.file); if (!t.checked && i >= 0) d.files.splice(i, 1); }
  });
  main.addEventListener("click", function (e) {
    var lg = e.target.closest("[data-login]"); if (lg) { S.role = lg.getAttribute("data-login"); S.user = true; S.tab = "todo"; S.open = null; render(); window.scrollTo(0, 0); return toast("已登入：" + who() + "（" + ROLE[S.role].name + "）"); }
    var o = e.target.closest("[data-open]"); if (o) { S.open = o.getAttribute("data-open"); S.ret = false; render(); window.scrollTo(0, 0); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act"), a = S.open && byNo(S.open), me = { who: who(), role: ROLE[S.role].name, t: stamp() };
    if (act === "back") { S.open = null; S.ret = false; render(); }
    else if (act === "reset") { init(); save(); S.draft = null; S.tab = "todo"; render(); toast("假資料已恢復原樣"); }
    else if (act === "addrow") { S.draft.items.push({ d: "", amt: "" }); render(); }
    else if (act === "ret") { S.ret = true; render(); }
    else if (act === "retx") { S.ret = false; render(); }
    else if (act === "ret2") { var why = $("reason").value.trim(); if (!why) return toast("請寫退回原因"); a.log.push({ who: me.who, role: me.role, act: "退回補件", t: me.t, note: why }); a.status = "returned"; save(); S.ret = false; S.open = null; render(); toast("已退回給 " + a.club + " 的請款人補件"); }
    else if (act === "ok") {
      var f = STEP[a.status], nx = FLOW[f.i + 1]; a.log.push({ who: me.who, role: me.role, act: f.act, t: me.t, st: f.st }); a.status = nx ? nx.st : "done"; if (f.st === "lead") a.sent = true; save(); S.open = null; render();
      toast(f.st === "lead" ? "已送交校友會。打開校友會端，秘書的「待我處理」就看得到這張單" : nx ? "已送出，下一關：" + nx.label : "已登錄撥款，這張單結案");
    }
    else if (act === "resend") { a.log.push({ who: me.who, role: "請款人", act: "補件後重新送出", t: me.t }); a.status = "fin"; save(); S.open = null; render(); toast("已重新送出，從社團財務長開始簽核"); }
    else if (act === "submit") {
      var d = S.draft, T = TYPES[d.type]; d.items = d.items.filter(function (x) { return x.d || x.amt; });
      var c = calc(d, null), miss = T.needs.filter(function (n) { return d.files.indexOf(n) < 0; }), err = !d.title.trim() ? "請填活動或專案名稱" : !d.date ? "請選活動日期" : c.total <= 0 ? "請至少填一筆費用明細" : miss.length ? "還缺附件：" + miss.join("、") : c.grant <= 0 ? "可補助金額是 0，不能送出（看「系統試算」的原因）" : "";
      if (err) { if (!d.items.length) d.items = [{ d: "", amt: "" }]; render(); return toast(err); }
      S.seq++; d.no = "A" + YEAR + "-" + ("00" + S.seq).slice(-3); d.status = "fin"; d.grant = c.grant; d.batch = batch(new Date()); d.log = [{ who: me.who, role: "請款人", act: "送出報銷單", t: me.t }];
      S.apps.unshift(d); save(); S.draft = null; S.open = d.no; render(); window.scrollTo(0, 0); toast("已送出 " + d.no + "。下一關：社團財務長 " + person(HOME, "fin"));
    }
  });
  // 另一個分頁（另一端）改了資料，這一頁跟著更新
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    var before = S.apps.filter(function (a) { return a.sent; }).length; load();
    var after = S.apps.filter(function (a) { return a.sent; }).length;
    if (S.open && !byNo(S.open)) S.open = null;
    if (!S.draft || S.tab !== "new") render(); else renderBar();
    toast(SIDE === "hq" && after > before ? "有社團送來新的申請單" : "另一端有更新，畫面已同步");
  });
  load(); render();
})();

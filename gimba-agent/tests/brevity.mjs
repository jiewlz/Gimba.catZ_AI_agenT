// Owner feedback 2026-11-29: replies too long, asking home/experience feels like a questionnaire,
// unasked hereditary-disease warnings scare customers off. Replays the two real chats (fake wording kept short).
//   npm run dev  ->  node tests/brevity.mjs [--runs 3]
const BASE = "http://127.0.0.1:8787";
const RUNS = Number(process.argv[process.argv.indexOf("--runs") + 1] || 3);
const CASES = [
  { id: "英短男生", turns: ["我想養貓", "英短 男生吧", "大概五萬"] },
  { id: "曼赤肯預算低", turns: ["想養曼赤肯", "預算一萬"] },
  { id: "一次說完", turns: ["想要英短，預算六萬"] },
  { id: "推薦後補充狀況", turns: ["想要短腿的", "五萬左右", "住透天，家裡有養一隻狗"], lastPath: "noted", noStale: /掉毛/ },
  { id: "推薦後問問題", turns: ["想要英短，預算六萬", "看貓要預約嗎？"], lastPath: /answer_only|visit/ },
  { id: "推薦後改品種", turns: ["想要英短，預算六萬", "還是曼赤肯好了"], lastPath: "recommend_again" },
  { id: "有問健康", turns: ["想養英短，預算六萬，英短容易生什麼病？"], healthAsked: true, mustMention: /心|腎|HCM|PKD/ },
];
const ASK_HOME = /住|房型|套房|透天|大樓|空間|小孩|其他寵物|養過|第一次養|養貓經驗/;
const SCARE = /HCM|PKD|心肌|多囊腎|心臟|腎臟|基因檢測|遺傳|超音波|脊椎|關節|體重控制|跳太高/i;
const INVITE = "歡迎來貓舍看看寶寶！方便留個稱呼和聯絡方式嗎？老闆會跟您約時間。";
let fail = 0;
for (let run = 1; run <= RUNS; run++) for (const c of CASES) {
  let state = null;
  for (const m of c.turns) {
    const r = await fetch(`${BASE}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId: "brevity", state, message: m, options: { log: false } }) });
    const d = await r.json();
    state = d.state;
    const body = d.reply.replace(INVITE, "").trim();
    const probs = [];
    if (ASK_HOME.test(body) && /[？?]/.test(body)) probs.push("問了居住或養貓經驗");
    if (!c.healthAsked && SCARE.test(body)) probs.push("主動提遺傳病");
    const n = body.replace(/s/g, "").length;
    if (n > 90) probs.push(`太長 ${n} 字`);
    if (c.mustMention && !c.mustMention.test(body)) probs.push("客人問了健康卻沒回答");
    const last = m === c.turns.at(-1);
    if (last && c.lastPath && !(typeof c.lastPath === "string" ? d.debug.path === c.lastPath : c.lastPath.test(d.debug.path))) probs.push(`走錯路徑 ${d.debug.path}`);
    if (c.noStale && c.noStale.test(body)) probs.push("把之前的問題搬回來");
    if (probs.length) fail++;
    console.log(`${probs.length ? "✗" : "✓"} [${run}] ${c.id}｜客人：${m}\n   ${d.debug.path}（${body.length} 字）：${d.reply.replace(/\n+/g, " ")}${probs.length ? `\n   問題：${probs.join("、")}` : ""}`);
  }
}
console.log(fail ? `\n${fail} 則有問題` : "\n全部通過");
process.exit(fail ? 1 : 0);

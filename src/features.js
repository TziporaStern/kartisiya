/* ===== תוספות: שאלון, חשבון, תלושים, פניות, שיתוף ===== */
const SUP_LIST=window.KARTISIYA_SUPS||[];const SUP_NAME=Object.fromEntries(SUP_LIST);
const NEWS=window.KARTISIYA_NEWS||[];
const OFFLINE=!!window.KARTISIYA_OFFLINE;
const HAS_LOGIN=!!(SITE.googleClientId&&SITE.apiUrl)&&!OFFLINE;
const WEB_URL=/^https?:$/.test(location.protocol)?location.origin+location.pathname:SITE.siteUrl;
const FMT={physical:"פיזי",digital:"דיגיטלי"};
const isoDay=(t=new Date())=>new Date(t.getTime()-t.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const daysTo=d=>Math.round((Date.parse(d+"T12:00:00")-Date.parse(isoDay()+"T12:00:00"))/864e5);
const nice=d=>d?d.split("-").reverse().join("."):"";
const isNew=d=>!!d.since&&daysTo(d.since)>=-30;
const obj=(v,d)=>v&&typeof v==="object"&&!Array.isArray(v)?v:d;
let profile=obj(LS.get("profile",{}),{}),cardInfo=obj(LS.get("cardInfo",{}),{}),vouchers=LS.get("vouchers",[]),notes=obj(LS.get("notes",{}),{});
if(!Array.isArray(vouchers))vouchers=[];
const formatOk=(card,f)=>{const own=cardInfo[card]?.format;if(own)return own===f||own==="both";const k=cardById[card]?.formats;return !k||k.includes(f)};

function assignSups(){const byCat={};OFFICIAL.forEach(d=>{if(d.category&&!byCat[d.category])byCat[d.category]=d.sups});
  DATA.forEach(d=>{if(!d.sups)d.sups=byCat[d.category]||(GROUP[gkey(d.name)]||[]).find(x=>x.sups)?.sups||["other"]})}
function renderSups(){const has=new Set(DATA.flatMap(d=>d.sups||[]));
  $("#sups").innerHTML=SUP_LIST.filter(([id])=>has.has(id)).map(([id,n])=>`<button type="button" class="chip pick" data-sup="${id}" aria-pressed="${F.sups.has(id)}">${esc(n)}</button>`).join("")}
$("#sups").addEventListener("click",e=>{const b=e.target.closest("[data-sup]");if(!b)return;const id=b.dataset.sup,x=$("#sups").scrollLeft;F.sups.has(id)?F.sups.delete(id):F.sups.add(id);render();$("#sups").scrollLeft=x;$(`#sups [data-sup="${id}"]`)?.focus({preventScroll:true})});
$("#fLoose").addEventListener("change",e=>{F.loose=e.target.checked;render()});
$("#fNew").addEventListener("change",e=>{F.isNew=e.target.checked;render()});
const moreBtn=(n,shown)=>n>shown?`<div class="more"><button class="btn" type="button" id="moreBtn">הצגת עוד (נשארו ${n-shown})</button></div>`:"";

/* ----- קישור לשיתוף ----- */
let hashReady=false;
function stateHash(){const p=new URLSearchParams();for(const k of ["q","cat","city","card","type","format"])if(F[k])p.set(k,F[k]);if(F.min)p.set("min",F.min);if(F.isNew)p.set("new",1);if(F.sups.size)p.set("sup",[...F.sups].join(","));return p.toString()}
function syncHash(){if(!hashReady||OFFLINE)return;const h=stateHash();try{history.replaceState(null,"",h?"#"+h:location.pathname+location.search)}catch{}}
function readHash(){const h=location.hash.slice(1);if(!h||!h.includes("="))return null;const p=new URLSearchParams(h);
  for(const k of ["q","cat","city","card","type","format"])if(p.get(k))F[k]=p.get(k);
  F.min=Math.min(50,Math.max(0,+p.get("min")||0));F.isNew=!!p.get("new");(p.get("sup")||"").split(",").forEach(x=>SUP_NAME[x]&&F.sups.add(x));
  showFilters();return p.get("store")}
function showFilters(){$("#q").value=F.q;for(const[k,s]of[["cat","#fCat"],["city","#fCity"],["card","#fCard"]]){$(s).value=F[k];if($(s).value!==F[k]){F[k]="";$(s).value=""}}
  $("#fMin").value=F.min;$("#fMinOut").textContent=F.min+"%";$("#fNew").checked=F.isNew;$("#onlyMine").checked=F.onlyMine;
  for(const[k,s]of[["type","#fType"],["format","#fFormat"]])$(s).querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.v===F[k]))}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast("הועתק")}catch{const a=document.createElement("textarea");a.value=t;(document.querySelector("dialog[open]")||document.body).append(a);a.select();const ok=document.execCommand("copy");a.remove();toast(ok?"הועתק":"ההעתקה נחסמה בדפדפן")}}
async function share(title,url){if(navigator.share){try{await navigator.share({title,url});return}catch(e){if(e?.name==="AbortError")return}}copyText(url)}
const searchUrl=()=>{const h=stateHash();return WEB_URL+(h?"#"+h:"")};
$("#btnShare").addEventListener("click",()=>share("כרטיסיה",searchUrl()));
$("#btnCopyLink").addEventListener("click",()=>copyText(searchUrl()));
$("#btnPrint").addEventListener("click",()=>{const n=SHOWN;SHOWN=1e6;render(true);setTimeout(()=>{print();SHOWN=n;render(true)},50)});
document.addEventListener("click",e=>{const m=document.querySelector(".menu[open]");if(m&&(!m.contains(e.target)||e.target.closest(".menu-box")))m.open=false});
document.addEventListener("keydown",e=>{if(e.key==="/"&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&!document.querySelector("dialog[open]")){e.preventDefault();$("#q").focus()}});

/* ----- חלון החנות ----- */
function branchHtml(d){if(!d.address)return "—";const one=(d.cities||[]).length<2;const parts=one?[d.address+(d.city&&!d.city.startsWith("רשת")?", "+d.city:"")]:d.address.split(" · ");
  const q=x=>encodeURIComponent(d.name+" "+x.replace(/[()]/g," "));
  if(F.city&&!one)parts.sort((a,b)=>b.includes(F.city)-a.includes(F.city));
  return `<ul class="branches">${parts.map(x=>`<li><span>${esc(one?d.address:x)}</span><span><a href="https://www.google.com/maps/search/?api=1&query=${q(x)}" target="_blank" rel="noopener">מפה</a> · <a href="https://waze.com/ul?q=${q(x)}&navigate=yes" target="_blank" rel="noopener">Waze</a></span></li>`).join("")}</ul>`}
const phoneHtml=p=>{const a=String(p||"").split("/").map(x=>x.trim()).filter(Boolean);return a.length?a.map(x=>{const n=x.replace(/[^\d*+]/g,"");return n.length>=4?`<a href="tel:${esc(n)}" dir="ltr">${esc(x)}</a>`:esc(x)}).join(" · "):"—"};
function enrichDetail(d){const k=gkey(d.name),all=GROUP[k]||[d];
  $("#dBody").insertAdjacentHTML("beforeend",`
   ${all.some(x=>+x.discount>0)?`<div class="calc"><label class="flabel" for="calcIn">מחשבון חיסכון</label><div class="row"><input class="in" id="calcIn" type="number" min="0" inputmode="decimal" placeholder="סכום ב-₪"></div><div id="calcOut" class="hint">הקלידו סכום קנייה, ונשווה בין הכרטיסים בחנות הזאת.</div></div>`:""}
   <div class="field"><label for="noteIn">הערה אישית (רק אתם רואים)</label><textarea id="noteIn" rows="2" maxlength="500">${esc(notes[k]||"")}</textarea></div>
   <div class="row"><button class="btn" type="button" id="shareStore">שיתוף החנות</button></div>`);
  $("#calcIn")?.addEventListener("input",e=>{const v=+e.target.value;const best={};all.forEach(x=>{if(+x.discount>0&&!(best[x.card]?.discount>=+x.discount))best[x.card]=x});
    $("#calcOut").innerHTML=v>0?Object.values(best).sort((a,b)=>b.discount-a.discount).map(x=>{const s=v*x.discount/100;return `<div><b>${esc(cardById[x.card]?.name||x.card)}</b>: ${String(x.discountText||"").includes("–")?"עד ":""}${s.toFixed(2)} ₪ חיסכון, לתשלום ${(v-s).toFixed(2)} ₪</div>`}).join("")+"<div>חישוב לפי האחוז שפורסם. התנאים והחריגים קובעים.</div>":"הקלידו סכום קנייה, ונשווה בין הכרטיסים בחנות הזאת."});
  $("#noteIn").addEventListener("change",e=>{const v=e.target.value.trim();v?notes[k]=v:delete notes[k];LS.set("notes",notes);toast("ההערה נשמרה")});
  $("#shareStore").addEventListener("click",()=>share(d.name+" · כרטיסיה",WEB_URL+"#store="+encodeURIComponent(k)))}
function openInfo(title,html){$("#infoTitle").textContent=title;$("#infoBody").innerHTML=html;if(!$("#info").open)$("#info").showModal()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-cardinfo]");if(!b)return;const c=cardById[b.dataset.cardinfo];openInfo(c.name,`<ul class="prices">${(c.issuerNotes||[]).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>${c.checkUrl?`<p style="margin:0"><a href="${esc(c.checkUrl)}" target="_blank" rel="noopener">בירור לפי הכרטיס שלכם, באתר המנפיק</a></p>`:""}`)});
$("#groups").addEventListener("click",e=>{const b=e.target.closest('[data-card="nedarim"]');if(b&&mine.has("nedarim"))toast("נדרים קארד: החנויות תלויות בקופה או בארגון. יש לברר לפני קנייה")});

/* ----- תלושים ותוקף ----- */
const saveV=()=>{LS.set("vouchers",vouchers);renderVouchers();renderAlerts()};
const expiring=()=>[...vouchers.map(v=>({name:v.name,exp:v.exp})),...Object.entries(cardInfo).filter(([id])=>mine.has(id)).map(([id,i])=>({name:cardById[id]?.name||id,exp:i.exp}))].filter(x=>x.exp&&daysTo(x.exp)<=30).sort((a,b)=>a.exp.localeCompare(b.exp));
const expText=x=>{const n=daysTo(x);return n<0?"פג תוקף ב-"+nice(x):n===0?"בתוקף עד היום":n===1?"בתוקף עד מחר":`בתוקף עד ${nice(x)}`+(n<=30?` (עוד ${n} ימים)`:"")};
function renderAlerts(){const l=expiring();$("#alerts").innerHTML=l.length?`<div class="alert"><b>שימו לב לתוקף:</b> ${l.slice(0,4).map(x=>esc(x.name)+" · "+expText(x.exp)).join(" | ")} <button class="btn mini" type="button" id="alertOpen">פתיחה</button></div>`:""}
$("#alerts").addEventListener("click",e=>{if(e.target.id==="alertOpen")openVouchers()});
function renderVouchers(){
  const cards=[...mine].filter(id=>cardById[id]).map(id=>`<div class="card-row"><b>${esc(cardById[id].name)}</b>${fmtSelect(id)}${expInput(id)}</div>`).join("");
  $("#vList").innerHTML=(cards?`<div class="flabel">הכרטיסים שסימנתי</div>${cards}`:"")+(vouchers.length?`<div class="flabel">תלושים וכרטיסים נוספים</div>`+vouchers.slice().sort((a,b)=>(a.exp||"9").localeCompare(b.exp||"9")).map(v=>`<div class="v-item ${v.exp&&daysTo(v.exp)<=30?"exp":""}"><div class="sp"><b>${esc(v.name)}</b> · ${FMT[v.format]||""}<div class="hint">${[v.exp?expText(v.exp):"",v.balance!==""&&v.balance!=null?"יתרה "+esc(v.balance)+" ₪":"",esc(v.note)].filter(Boolean).join(" · ")}</div></div><button class="btn mini" type="button" data-vbal="${esc(v.id)}">עדכון יתרה</button><button class="btn mini" type="button" data-vdel="${esc(v.id)}">מחיקה</button></div>`).join(""):"")||`<p class="hint">עוד לא נרשמו תלושים.</p>`}
const fmtSelect=id=>`<select data-cfmt="${id}" aria-label="צורת ${esc(cardById[id].name)}"><option value="">צורה: לא צוין</option>${[["physical","פיזי"],["digital","דיגיטלי"],["both","גם וגם"]].map(([v,t])=>`<option value="${v}" ${cardInfo[id]?.format===v?"selected":""}>${t}</option>`).join("")}</select>`;
const expInput=id=>`<input type="date" data-cexp="${id}" value="${esc(cardInfo[id]?.exp||"")}" aria-label="תוקף ${esc(cardById[id].name)}">`;
document.addEventListener("change",e=>{const f=e.target.dataset?.cfmt,x=e.target.dataset?.cexp,id=f||x;if(!id)return;cardInfo[id]=Object.assign({},cardInfo[id],f?{format:e.target.value}:{exp:e.target.value});LS.set("cardInfo",cardInfo);renderAlerts();if(F.format)render()});
function openVouchers(){renderVouchers();$("#v_cards").innerHTML=CARDS.map(c=>`<option value="${esc(c.name)}">`).join("");if(!$("#vouch").open)$("#vouch").showModal()}
$("#btnVouchers").addEventListener("click",openVouchers);
$("#vForm").addEventListener("submit",e=>{e.preventDefault();const v=i=>$("#v_"+i).value.trim();const long=s=>/\d{8,}/.test(s.replace(/[\s-]/g,""));
  if(long(v("name"))||long(v("note")))return toast("נראה שנרשם מספר כרטיס או קוד. רשמו רק שם או תיאור");
  vouchers.push({id:"v"+Date.now().toString(36),name:v("name"),format:v("format"),exp:v("exp"),balance:v("bal"),note:v("note")});saveV();e.target.reset();toast("נוסף")});
$("#vList").addEventListener("click",e=>{const d=e.target.dataset.vdel,b=e.target.dataset.vbal;
  if(d){if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent="למחוק?";return}vouchers=vouchers.filter(v=>v.id!==d);saveV()}
  if(b){const v=vouchers.find(x=>x.id===b);e.target.outerHTML=`<input class="in" style="max-width:110px" type="number" min="0" step="0.01" id="balIn" aria-label="יתרה חדשה" value="${esc(v.balance)}">`;const i=$("#balIn");i.focus();i.addEventListener("change",()=>{v.balance=i.value;saveV()})}});
$("#vIcs").addEventListener("click",()=>{const l=[...vouchers.map(v=>[v.name,v.exp]),...[...mine].map(id=>[cardById[id]?.name,cardInfo[id]?.exp])].filter(x=>x[0]&&x[1]&&daysTo(x[1])>=0);if(!l.length)return toast("אין תלושים עם תאריך תוקף");
  const t=s=>String(s).replace(/[\\;,]/g,"\\$&").replace(/\n/g," ");const nx=d=>{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10).replace(/-/g,"")};
  saveFile("כרטיסיה-תוקף.ics",["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//kartisiya//HE",...l.flatMap(([n,d],i)=>["BEGIN:VEVENT",`UID:kartisiya-${gkey(n).length}-${i}-${d}`,`DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,"")}`,`DTSTART;VALUE=DATE:${d.replace(/-/g,"")}`,`DTEND;VALUE=DATE:${nx(d)}`,`SUMMARY:${t("תוקף: "+n)}`,"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+t(n),"TRIGGER:-P7D","END:VALARM","END:VEVENT"]),"END:VCALENDAR",""].join("\r\n"))});

/* ----- התאמת כרטיס ----- */
function rank(city,sups,goal){const by={};DATA.forEach(d=>{if(city&&d.city!==city&&!(d.cities||[]).includes(city))return;if(sups.length&&!(d.sups||[]).some(x=>sups.includes(x)))return;const c=by[d.card]||(by[d.card]={card:d.card,s:new Map()});const k=gkey(d.name);c.s.set(k,Math.max(c.s.get(k)||0,+d.discount||0))});
  return Object.values(by).map(c=>{const v=[...c.s.values()],dd=v.filter(x=>x>0).sort((a,b)=>a-b);return{card:c.card,n:v.length,dn:dd.length,mid:dd.length?dd[dd.length>>1]:0,sum:dd.reduce((a,b)=>a+b,0)}}).sort((a,b)=>goal==="gift"?(b.n-b.dn)-(a.n-a.dn)||b.n-a.n:b.sum-a.sum||b.n-a.n)}
function recHtml(city,sups,goal){const l=rank(city,sups,goal).slice(0,5);return l.length?l.map(r=>{const c=cardById[r.card]||{name:r.card,color:"#888"};return `<div class="rec" style="--c:${c.color}"><div class="row"><b>${esc(c.name)}${mine.has(r.card)?" ✓":""}</b><button class="btn mini" type="button" data-recshow="${esc(r.card)}">הצגת החנויות</button></div><div class="hint">${r.n} חנויות${city?" ב"+esc(city):""}${r.dn?` · הנחה אופיינית ${r.mid}%`:" · כרטיס לתשלום, בלי הנחה קבועה"}</div>${c.url?`<a href="${esc(c.url)}" target="_blank" rel="noopener" style="font-size:13px">לאתר הכרטיס</a>`:""}</div>`}).join(""):`<p class="hint">לא נמצאו חנויות לבחירה הזאת. נסו עיר אחרת או פחות תחומים.</p>`}
let recSups=new Set();
function renderRec(){$("#recSups").innerHTML=supChips(recSups);$("#recOut").innerHTML=recHtml($("#recCity").value,[...recSups],profile.goal)}
const supChips=set=>SUP_LIST.filter(x=>x[0]!=="other").map(([id,n])=>`<button type="button" class="chip pick" data-pick="${id}" aria-pressed="${set.has(id)}">${esc(n)}</button>`).join("");
$("#btnRecommend").addEventListener("click",()=>{$("#recCity").innerHTML=$("#fCity").innerHTML;$("#recCity").value=profile.city||F.city||"";recSups=new Set(profile.sups||[]);renderRec();$("#rec").showModal()});
$("#recCity").addEventListener("change",renderRec);
$("#recSups").addEventListener("click",e=>{const id=e.target.closest("[data-pick]")?.dataset.pick;if(!id)return;recSups.has(id)?recSups.delete(id):recSups.add(id);renderRec()});
document.addEventListener("click",e=>{const id=e.target.closest("[data-recshow]")?.dataset.recshow;if(!id)return;const inQuiz=$("#quiz").open;const city=inQuiz?Q.city:$("#recCity").value,s=inQuiz?Q.sups:recSups;if(inQuiz)finishQuiz();$("#rec").close();
  resetFilters();F.onlyMine=false;LS.set("onlyMine",false);F.card=id;F.city=city;F.sups=new Set(s);showFilters();render();$("#results").scrollIntoView({behavior:"smooth"})});

/* ----- שאלון ----- */
let Q={},qi=0;
const QUIZ=[
 {t:"ברוכים הבאים לכרטיסיה",first:true,h:()=>`<p style="margin:0">כמה שאלות קצרות, כדי להציג הטבות שמתאימות לכם. אפשר לדלג על כל שאלה, ולשנות הכול אחר כך בסינון או בכפתור "שאלון התאמה".</p>${HAS_LOGIN?(ACC?`<p class="hint">אתם מחוברים בתור ${esc(ACC.name)}.</p>`:`<div class="admin-sec"><h3>כניסה עם גוגל</h3><p>כדי שההגדרות יישמרו לכם גם במחשב וגם בטלפון. אפשר גם להמשיך בלי כניסה.</p>${consentHtml()}<div id="gBtn"></div></div>`):`<p class="hint">ההגדרות נשמרות בדפדפן הזה בלבד.</p>`}<label class="check"><input type="checkbox" id="qNews" ${LS.get("siteNews",false)?"checked":""}><span>להציג לי באתר הודעה כשיש חידושים</span></label>`,
  on:()=>{if(HAS_LOGIN&&!ACC)googleButton("#gBtn")},save:()=>LS.set("siteNews",$("#qNews").checked)},
 {t:"אילו כרטיסים ותלושים יש לכם?",h:()=>GROUPS.map(([g,l])=>`<div><div class="group-label">${l}</div><div class="pick-grid">${CARDS.filter(c=>c.group===g).map(c=>`<button type="button" class="chip pick" data-qcard="${c.id}" aria-pressed="${Q.cards.has(c.id)}">${esc(c.name)}</button>`).join("")}</div></div>`).join(""),skip:()=>Q.cards=new Set(mine)},
 {t:"באיזו צורה הם, ועד מתי בתוקף?",when:()=>Q.cards.size,h:()=>`<p class="hint">פיזי או דיגיטלי, ותאריך תוקף אם יש. נזכיר כאן 30 יום לפני הסוף.</p>${[...Q.cards].filter(id=>cardById[id]).map(id=>`<div class="card-row"><b>${esc(cardById[id].name)}</b>${fmtSelect(id)}${expInput(id)}</div>`).join("")}`},
 {t:"באיזו עיר אתם קונים בדרך כלל?",h:()=>`<div class="field"><label for="qCity">עיר</label><select class="in" id="qCity">${$("#fCity").innerHTML}</select></div><p class="hint">התוצאות יסוננו לעיר הזאת. אפשר להחליף עיר בכל רגע בסינון.</p>`,on:()=>$("#qCity").value=Q.city,save:()=>Q.city=$("#qCity").value,skip:()=>Q.city=profile.city||""},
 {t:"מה מעניין אתכם במיוחד?",h:()=>`<div class="pick-grid">${supChips(Q.sups)}</div><p class="hint">בלי סימון נציג את כל התחומים.</p>`,skip:()=>Q.sups=new Set(profile.sups||[])},
 {t:"מה אתם מחפשים?",h:()=>`<div class="pick-grid">${[["discount","הנחה קבועה בקניות"],["gift","כרטיס או תלוש מתנה"],["both","גם וגם"]].map(([v,t])=>`<button type="button" class="chip pick" data-qgoal="${v}" aria-pressed="${Q.goal===v}">${t}</button>`).join("")}</div><div class="flabel">העדפה לצורת הכרטיס</div><div class="pick-grid">${[["","לא משנה"],["physical","פיזי"],["digital","דיגיטלי"]].map(([v,t])=>`<button type="button" class="chip pick" data-qfmt="${v}" aria-pressed="${Q.format===v}">${t}</button>`).join("")}</div>`,skip:()=>{Q.goal=profile.goal||"";Q.format=profile.format||""}},
 {t:"זה מה שמתאים לכם",last:true,h:()=>`<p class="hint">כרטיסים עם הכי הרבה הטבות לפי התשובות שלכם. ✓ מסמן כרטיס שכבר יש לכם.</p>${recHtml(Q.city,[...Q.sups],Q.goal)}`}];
const qSteps=()=>QUIZ.filter(s=>!s.when||s.when());
function startQuiz(){Q={cards:new Set(mine),city:profile.city||"",sups:new Set(profile.sups||[]),goal:profile.goal||"",format:profile.format||""};qi=0;drawQuiz();if(!$("#quiz").open)$("#quiz").showModal()}
function drawQuiz(){const st=qSteps(),s=st[qi];$("#quizTitle").textContent=s.t;$("#quizSteps").innerHTML=st.map((_,i)=>`<i class="${i<=qi?"done":""}"></i>`).join("");$("#quizBody").innerHTML=s.h();$("#quizBack").hidden=!qi;$("#quizSkip").hidden=!!(s.first||s.last);$("#quizSkipAll").hidden=!!s.last;$("#quizNext").textContent=s.last?"להטבות שלי":s.first?"מתחילים":"המשך";s.on?.()}
function moveQuiz(skip){const s=qSteps()[qi];if(skip)s.skip?.();else s.save?.();if(s.last){finishQuiz();$("#results").scrollIntoView({behavior:"smooth"});return}qi=Math.min(qi+1,qSteps().length-1);drawQuiz()}
function finishQuiz(){mine=new Set(Q.cards);profile={city:Q.city,sups:[...Q.sups],goal:Q.goal,format:Q.format};LS.set("mine",[...mine]);LS.set("profile",profile);LS.set("quizDone",1);applyProfile(true);$("#quiz").close();toast("נשמר. אפשר לשנות הכול בסינון")}
function applyProfile(setMine){F.city=profile.city||"";F.sups=new Set((profile.sups||[]).filter(x=>SUP_NAME[x]));F.format=profile.format||"";if(setMine){F.onlyMine=OFFICIAL.some(d=>mine.has(d.card));LS.set("onlyMine",F.onlyMine)}renderWallet();showFilters();renderAlerts();render()}
$("#quizNext").addEventListener("click",()=>moveQuiz(false));$("#quizSkip").addEventListener("click",()=>moveQuiz(true));
$("#quizBack").addEventListener("click",()=>{qSteps()[qi].save?.();qi=Math.max(0,qi-1);drawQuiz()});
$("#quizSkipAll").addEventListener("click",()=>$("#quiz").close());
$("#quiz").addEventListener("close",()=>LS.set("quizDone",1));
$("#btnQuiz").addEventListener("click",startQuiz);
$("#quizBody").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset,tog=(s,v)=>s.has(v)?s.delete(v):s.add(v);
  if(d.qcard)tog(Q.cards,d.qcard);else if(d.pick)tog(Q.sups,d.pick);else if(d.qgoal)Q.goal=Q.goal===d.qgoal?"":d.qgoal;else if("qfmt" in d)Q.format=d.qfmt;else return;
  if(d.qcard||d.pick)b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true");else drawQuiz()});

/* ----- פניות ----- */
function openMsg(type,d){$("#m_type").value=type||"general";if(d)$("#m_text").value=`חנות: ${d.name}\nכרטיס: ${cardById[d.card]?.name||d.card}\nעיר: ${d.city||"-"}\nמה צריך לתקן: `;msgMode();if(ACC&&!$("#m_mail").value){$("#m_mail").value=ACC.email;$("#m_name").value=ACC.name}if($("#legal").open)$("#legal").close();if(!$("#msg").open)$("#msg").showModal()}
function msgMode(){const c=$("#m_type").value==="card";$("#m_card").hidden=!c;$("#m_cardhint").hidden=!c;$("#m_cname").required=c;$("#m_text").required=!c;const pub=!SITE.apiUrl&&!SITE.contactEmail;$("#m_who").hidden=!SITE.apiUrl;$("#m_send").textContent=SITE.apiUrl?"שליחה":SITE.contactEmail?"שליחה במייל":"המשך לשליחה";$("#m_public").textContent=pub?"בשלב ההרצה הפנייה נפתחת בדף פתוח לציבור ב-GitHub, וצריך שם חשבון. אל תכתבו פרטים אישיים.":""}
$("#m_type").addEventListener("change",msgMode);
document.addEventListener("click",e=>{const b=e.target.closest("[data-msg]");if(b)openMsg(b.dataset.msg)});
function msgData(){const v=i=>$("#m_"+i).value.trim(),card=v("type")==="card";return{type:v("type"),typeName:$("#m_type").selectedOptions[0].textContent,name:v("name"),email:v("mail"),hp:$("#m_hp").value,text:[card?`שם הכרטיס: ${v("cname")}\nצורה: ${v("cformat")}\nאתר: ${v("curl")||"-"}\nרשימת חנויות: ${v("clist")||"-"}`:"",v("text")].filter(Boolean).join("\n\n")}}
$("#m_copy").addEventListener("click",()=>{const m=msgData();copyText(m.typeName+"\n\n"+m.text)});
$("#msgForm").addEventListener("submit",async e=>{e.preventDefault();const m=msgData(),b=$("#m_send");
  if(!SITE.apiUrl){const q=`${encodeURIComponent(m.typeName)}&body=${encodeURIComponent(m.text)}`;if(SITE.contactEmail)location.href=`mailto:${SITE.contactEmail}?subject=${q}`;else window.open(`${SITE.repoUrl}/issues/new?title=${q}`,"_blank","noopener");return}
  b.disabled=true;try{await api("message",m);$("#msg").close();e.target.reset();toast("ההודעה נשלחה. תודה!")}catch(x){toast(x.message==="busy"?"יש עומס כרגע. נסו שוב בעוד כמה דקות":"השליחה נכשלה. ההודעה נשארה כאן, נסו שוב")}b.disabled=false});

/* ----- שרת וחשבון גוגל ----- */
async function api(action,data){const r=await fetch(SITE.apiUrl,{method:"POST",body:JSON.stringify(Object.assign({action,session:ACC?.session},data))});const j=await r.json();if(!j.ok){const e=new Error(j.error||"error");if(j.error==="session"&&ACC){ACC=null;LS.set("acc",null);accButton()}throw e}return j}
let ACC=HAS_LOGIN?LS.get("acc",null):null;
const SYNC=["mine","favs","profile","cardInfo","vouchers","notes","onlyMine"];
const snapshot=()=>Object.fromEntries(SYNC.map(k=>[k,LS.get(k,null)]));
let pushT=0,muteSync=false;const lsSet=LS.set;
LS.set=(k,v)=>{lsSet(k,v);if(SYNC.includes(k)&&!muteSync){lsSet("changedAt",Date.now());if(ACC){clearTimeout(pushT);pushT=setTimeout(pushSync,1500)}}};
function pushSync(){if(!ACC)return;clearTimeout(pushT);pushT=0;api("save",{prefs:snapshot(),changedAt:LS.get("changedAt",0)}).catch(()=>{})}
function cleanPrefs(p){p=obj(p,{});const strs=(a,n)=>Array.isArray(a)?a.filter(x=>typeof x==="string").slice(0,n):[];const day=x=>/^\d{4}-\d\d-\d\d$/.test(x||"")?x:"";const s=(x,n)=>String(x??"").slice(0,n);
  const pr=obj(p.profile,{});return{mine:strs(p.mine,200),favs:strs(p.favs,3000),onlyMine:!!p.onlyMine,profile:{city:s(pr.city,60),sups:strs(pr.sups,30).filter(x=>SUP_NAME[x]),goal:s(pr.goal,10),format:FMT[pr.format]?pr.format:""},
  cardInfo:Object.fromEntries(Object.entries(obj(p.cardInfo,{})).slice(0,200).map(([k,v])=>[s(k,60),{format:["physical","digital","both"].includes(v?.format)?v.format:"",exp:day(v?.exp)}])),
  vouchers:(Array.isArray(p.vouchers)?p.vouchers:[]).slice(0,300).map(v=>({id:s(v?.id,40),name:s(v?.name,80),format:FMT[v?.format]?v.format:"physical",exp:day(v?.exp),balance:s(v?.balance,12),note:s(v?.note,200)})),
  notes:Object.fromEntries(Object.entries(obj(p.notes,{})).slice(0,1000).map(([k,v])=>[s(k,120),s(v,500)]))}}
function applyPrefs(raw,merge){const p=cleanPrefs(raw);if(merge){p.mine=[...new Set([...p.mine,...mine])];p.favs=[...new Set([...p.favs,...favs])];const ids=new Set(p.vouchers.map(v=>v.id));p.vouchers.push(...vouchers.filter(v=>!ids.has(v.id)));p.notes=Object.assign(p.notes,notes);p.cardInfo=Object.assign(p.cardInfo,cardInfo);if(profile.city||profile.sups?.length)p.profile=profile}
  muteSync=true;for(const k of SYNC)LS.set(k,p[k]);muteSync=false;mine=new Set(p.mine.filter(id=>cardById[id]||id.startsWith("c_")));favs=new Set(p.favs);profile=p.profile;cardInfo=p.cardInfo;vouchers=p.vouchers;notes=p.notes;F.onlyMine=p.onlyMine;if(merge)LS.set("profile",profile)}
const CONSENT="אני מסכים/ה לקבל מאתר כרטיסיה עדכונים ופרסומות במייל ובאתר. אפשר לבטל בכל עת.";
const consentHtml=()=>`<label class="check"><input type="checkbox" id="cMail" ${ACC?.marketing?"checked":""}><span>${CONSENT} (לא חובה)</span></label>`;
let gsi;
function loadGsi(){return gsi||(gsi=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=()=>{google.accounts.id.initialize({client_id:SITE.googleClientId,callback:onGoogle});ok()};s.onerror=()=>{gsi=null;no()};document.head.append(s)}))}
async function googleButton(sel){try{await loadGsi();const el=$(sel);if(el)google.accounts.id.renderButton(el,{theme:"outline",size:"large",text:"continue_with",locale:"he"})}catch{const el=$(sel);if(el)el.textContent="הכניסה עם גוגל לא זמינה כרגע. אפשר להמשיך בלעדיה."}}
async function onGoogle(res){try{const marketing=!!$("#cMail")?.checked;const j=await api("login",{credential:res.credential,marketing,consentText:marketing?CONSENT:""});ACC={name:j.name,email:j.email,session:j.session,marketing:j.marketing};LS.set("acc",ACC);if(j.prefs)applyPrefs(j.prefs,true);lsSet("changedAt",Date.now());pushSync();accButton();applyProfile(false);toast("שלום "+j.name);
   if($("#quiz").open){if(j.prefs&&profile.city){$("#quiz").close()}else startQuiz()}if($("#acct").open)openAcct()}catch{toast("הכניסה נכשלה. נסו שוב")}}
function accButton(){const b=$("#btnAccount");b.hidden=!HAS_LOGIN;b.textContent=ACC?"החשבון שלי":"כניסה"}
function openAcct(){$("#acctBody").innerHTML=ACC?`<p style="margin:0">מחוברים בתור <b>${esc(ACC.name)}</b> (<span dir="ltr">${esc(ACC.email)}</span>). ההגדרות נשמרות בחשבון.</p>${consentHtml()}<div class="row"><button class="btn primary" type="button" id="aSave">שמירת ההעדפה</button><button class="btn" type="button" id="aOut">יציאה</button><button class="btn" type="button" id="aAll">יציאה מכל המכשירים</button><button class="btn ghost" type="button" id="aDel">מחיקת החשבון</button></div><p class="hint">המחיקה מסירה מהשרת את השם, הדוא"ל וההגדרות. מה שנשמר בדפדפן הזה נשאר.</p>`:`<p style="margin:0">כניסה עם גוגל שומרת את הכרטיסים, התלושים והסינון שלכם, והם יופיעו בכל מכשיר.</p>${consentHtml()}<div id="gBtn2"></div><p class="hint"><button class="linkbtn" type="button" data-legal="privacy" style="border:0;background:none;padding:0;color:var(--accent)">מדיניות הפרטיות</button></p>`;if(!$("#acct").open)$("#acct").showModal();if(!ACC)googleButton("#gBtn2")}
$("#btnAccount").addEventListener("click",openAcct);
$("#acctBody").addEventListener("click",async e=>{const id=e.target.id;if(id==="aSave"){const m=$("#cMail").checked;try{await api("consent",{marketing:m,consentText:m?CONSENT:""});ACC.marketing=m;LS.set("acc",ACC);toast("נשמר")}catch{toast("השמירה נכשלה. נסו שוב")}}
  if(id==="aOut"){if(pushT)pushSync();ACC=null;LS.set("acc",null);accButton();$("#acct").close();toast("יצאתם מהחשבון")}
  if(id==="aAll"){try{await api("logoutAll",{});ACC=null;LS.set("acc",null);accButton();$("#acct").close();toast("החשבון נותק מכל המכשירים")}catch{toast("הפעולה נכשלה. נסו שוב")}}
  if(id==="aDel"){if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent="ללחוץ שוב למחיקה סופית";return}try{await api("delete",{});ACC=null;LS.set("acc",null);accButton();$("#acct").close();toast("החשבון נמחק")}catch{toast("המחיקה נכשלה. נסו שוב")}}});
async function pullSync(){if(!ACC)return;try{const j=await api("load",{});ACC.marketing=j.marketing;LS.set("acc",ACC);if(j.prefs&&j.changedAt>LS.get("changedAt",0)){applyPrefs(j.prefs,false);lsSet("changedAt",j.changedAt);applyProfile(false)}else if(LS.get("changedAt",0)>(j.changedAt||0))pushSync()}catch{}}

/* ----- חידושים, העברה בין מכשירים, מייל וטלפון ----- */
function openNews(){lsSet("newsSeen",NEWS[0]?.date||"");$("#btnNews").textContent="מה חדש";openInfo("מה חדש",NEWS.map(n=>`<div><b>${esc(n.title)}</b> <span class="hint">${nice(n.date)}</span><ul class="prices">${n.items.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`).join(""))}
$("#btnNews").addEventListener("click",openNews);
$("#btnTransfer").addEventListener("click",()=>{openInfo("העברת ההגדרות למכשיר אחר",`<p class="hint">העתיקו את הקוד, ובמכשיר השני הדביקו אותו כאן. הקוד כולל את הכרטיסים, התלושים, ההערות והמועדפים.</p><textarea class="in" id="tCode" rows="5" dir="ltr"></textarea><div class="row"><button class="btn" type="button" id="tCopy">העתקת הקוד שלי</button><button class="btn primary" type="button" id="tLoad">טעינת הקוד שהודבק</button></div>`);
  $("#tCopy").onclick=()=>{const c=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(snapshot()))));$("#tCode").value=c;copyText(c)};
  $("#tLoad").onclick=()=>{try{const p=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($("#tCode").value.trim()),c=>c.charCodeAt(0))));if(!obj(p,null))throw 0;applyPrefs(p,true);lsSet("changedAt",Date.now());applyProfile(false);$("#info").close();toast("ההגדרות נטענו")}catch{toast("הקוד אינו תקין")}}});
$("#btnWipe").addEventListener("click",()=>{openInfo("מחיקת המידע שלי מהדפדפן",`<p class="hint">הכרטיסים, התלושים, ההערות, המועדפים והתשובות לשאלון יימחקו מהדפדפן הזה. כדאי לעשות זאת במחשב משותף. ${ACC?"המידע בחשבון נשאר, ואפשר למחוק אותו בחלון החשבון.":"אי אפשר לשחזר אותם."}</p><div class="row"><button class="btn primary" type="button" id="wipeGo">מחיקה</button></div>`);$("#wipeGo").onclick=()=>{ACC=null;wipeLocal();location.hash="";location.reload()}});
function wipeLocal(){clearTimeout(pushT);for(const k of Object.keys(localStorage))if(k.startsWith("kartisiya:"))localStorage.removeItem(k)}
const ZOOMS=[1,1.15,1.3];function setZoom(i){document.body.style.zoom=ZOOMS[i]===1?"":ZOOMS[i];$("#zoomBtn").textContent=i===2?"טקסט בגודל רגיל":"הגדלת הטקסט"}
$("#zoomBtn").addEventListener("click",()=>{const i=(LS.get("zoom",0)+1)%3;LS.set("zoom",i);setZoom(i)});
function startFeatures(){
  setZoom(LS.get("zoom",0)%3);accButton();renderAlerts();
  renderNewCity();
  if(SITE.infoEmail||SITE.infoPhone)$("#mailRow").insertAdjacentHTML("afterend",(SITE.infoEmail?`<li>מידע במייל: שלחו עיר, כרטיס או שם חנות אל <code style="user-select:all" dir="ltr">${esc(SITE.infoEmail)}</code></li>`:"")+(SITE.infoPhone?`<li>מידע בטלפון: <a dir="ltr" href="tel:${esc(SITE.infoPhone.replace(/[^\d*+]/g,""))}">${esc(SITE.infoPhone)}</a></li>`:""));
  if(window.KARTISIYA_BETA)document.querySelector("header.top").insertAdjacentHTML("beforebegin",`<div class="beta">גרסת הרצה, לפני השקה רשמית. הרשימות עדיין בבדיקה.</div>`);
  const linked=location.hash.includes("="),store=readHash();
  if(!linked&&LS.get("profile",null))applyProfile(false);else render();
  hashReady=true;
  if(store&&GROUP[store])openDetail(GROUP[store][0].id);
  const unseen=NEWS[0]&&LS.get("newsSeen","")<NEWS[0].date;if(unseen)$("#btnNews").textContent="מה חדש ●";
  if(!LS.get("quizDone",0)&&!linked&&!OFFLINE)startQuiz();else if(unseen&&!linked&&LS.get("siteNews",false))openNews();
  pullSync();
  if("serviceWorker" in navigator&&!OFFLINE&&location.protocol==="https:"&&!window.claude)navigator.serviceWorker.register("sw.js").catch(()=>{});
}

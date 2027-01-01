/* ===== פרסומות באתר ===== */
const ADS=window.KARTISIYA_ADS||{ads:[],prices:{}};const AD_AT=8;
const todayAd=isoDay();let feedPick=adPick(ADS.ads,"feed",todayAd);
/* בקובץ האופליין אין תמונות, ולכן מוצגות בו רק מודעות מעוצבות */
const adShow=(a,slot)=>a&&!(OFFLINE&&a.kind==="image")?adHtml(a,slot):"";
const feedAd=()=>feedPick?adShow(feedPick,"feed"):"";
function renderAds(){for(const slot of ["side","wide"]){const el=$(`[data-slot="${slot}"]`);if(el){el.innerHTML=adShow(adPick(ADS.ads,slot,todayAd),slot);el.hidden=!el.innerHTML}}}
document.addEventListener("click",e=>{const a=e.target.closest("[data-ad]");if(a&&SITE.apiUrl&&!OFFLINE)api("adclick",{ad:a.dataset.ad}).catch(()=>{})});
function adsPage(){const p=ADS.prices||{},launch=+p.launch||0,rows=Object.keys(AD_SLOTS).filter(k=>+p[k]>0);
  return `<p>האתר חינמי לגולשים, והפרסום בו מאפשר להמשיך לפתח ולהוסיף כרטיסים.</p>
  ${launch&&launch<100?`<p><b>מחיר השקה למפרסמים הראשונים: ${launch===25?"רבע מהמחיר המלא":launch+"% מהמחיר המלא"}.</b></p>`:""}
  ${rows.length?`<table class="list"><thead><tr><th>מקום</th><th>מחיר מלא לחודש</th>${launch?"<th>מחיר השקה</th>":""}</tr></thead><tbody>${rows.map(k=>`<tr><td>${AD_SLOTS[k]}</td><td class="num">${launch?`<s>${+p[k]} ₪</s>`:+p[k]+" ₪"}</td>${launch?`<td class="num"><b>${Math.round(p[k]*launch/100)} ₪</b></td>`:""}</tr>`).join("")}</tbody></table>`:""}
  <h3>המקומות</h3><ul>${Object.values(AD_SLOTS).map(x=>`<li>${x}</li>`).join("")}</ul>
  <h3>איך זה עובד</h3><ul><li>אפשר לשלוח מודעה מוכנה, או טקסט וקישור ונעצב עבורכם.</li><li>כל מודעה מסומנת במילה "פרסומת", ומוצגת בתאריכים שנקבעו מראש.</li><li>פרסום אינו משנה את סדר החנויות או את ההתאמה של הכרטיסים.</li><li>לא מתקבלות מודעות שאינן הולמות את הציבור החרדי.</li></ul>
  <p><button class="btn primary" type="button" data-msg="ads">פנייה לפרסום</button></p>`}

/* ===== חיפוש חכם: "משקפיים בירושלים עם כספא" ===== */
const SMART=window.KARTISIYA_SMART||{aliases:{},supWords:{}};let smartDb=null;
function smartParse(q){if(!smartDb)smartDb={cities:uniq("city"),cards:CARDS.map(c=>({id:c.id,name:c.name.split(" (")[0],aliases:SMART.aliases[c.id]||[]})),sups:SUP_LIST.filter(x=>x[0]!=="other"),supWords:SMART.supWords};return parseQuery(q,smartDb)}
function renderSmart(){const box=$("#smart");box.innerHTML="";if(F.q.length<3)return;const p=smartParse(F.q);const parts=[p.city,...p.cards.map(id=>cardById[id]?.name.split(" (")[0]),...p.sups.map(x=>SUP_NAME[x]),p.words.length?`"${p.words.join(" ")}"`:""].filter(Boolean);
  if(!(p.city||p.cards.length||p.sups.length)||(parts.length<2&&!p.city&&!p.cards.length))return;
  box.innerHTML=`<button class="btn smart-btn" type="button">סינון חכם: ${parts.map(esc).join(" · ")}</button>`;box.firstChild.onclick=()=>{resetFilters();if(p.city)F.city=p.city;if(p.cards.length===1)F.card=p.cards[0];F.sups=new Set(p.sups);F.q=p.words.join(" ");F.onlyMine=false;showFilters();box.innerHTML="";render();$("#results").scrollIntoView({behavior:"smooth",block:"start"})}}
$("#q").addEventListener("input",()=>setTimeout(renderSmart,120));
$("#q").addEventListener("keydown",e=>{if(e.key==="Enter")$("#smart button")?.click()});
function dist(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const c=[i];let m=i;for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));m=Math.min(m,c[j])}if(m>max)return max+1;p=c}return p[b.length]}
/* כשאין תוצאות: שמות דומים, ואילו סינונים חוסמים */
function emptyHelp(){const out=[],q=gkey(F.q);if(q.length>2){const max=q.length>6?2:1;const near=Object.entries(GROUP).map(([k,v])=>[Math.min(dist(q,k,max),k.length>q.length+1?dist(q,k.slice(0,q.length),max):99),v[0].name]).filter(x=>x[0]<=max).sort((a,b)=>a[0]-b[0]).slice(0,5);if(near.length)out.push(`<div>אולי התכוונתם ל: ${near.map(x=>`<button class="btn mini" type="button" data-try="${esc(x[1])}">${esc(x[1])}</button>`).join(" ")}</div>`)}
  if(F.onlyMine&&mine.size)out.push(`<button class="btn mini" type="button" data-try-all>לחפש בכל הכרטיסים</button>`);if(F.city)out.push(`<button class="btn mini" type="button" data-try-city>לחפש בכל הערים</button>`);
  return out.length?`<div class="empty-help">${out.join("")}</div>`:""}
$("#results").addEventListener("click",e=>{const t=e.target.closest("[data-try],[data-try-all],[data-try-city]");if(!t)return;if(t.dataset.try)F.q=t.dataset.try;else if("tryAll" in t.dataset){F.onlyMine=false;LS.set("onlyMine",false)}else F.city="";showFilters();render()});

/* ===== העיר הקרובה: החישוב בדפדפן בלבד, והמיקום לא נשמר ולא נשלח ===== */
const CITY_POS={"ירושלים":[31.78,35.21],"בני ברק":[32.085,34.834],"בית שמש":[31.745,34.988],"ביתר עילית":[31.697,35.116],"מודיעין עילית":[31.932,35.042],"אלעד":[32.052,34.951],"אשדוד":[31.80,34.65],"פתח תקווה":[32.089,34.886],"תל אביב-יפו":[32.07,34.78],"חיפה":[32.80,34.99],"נתניה":[32.33,34.857],"רחובות":[31.894,34.811],"ראשון לציון":[31.97,34.79],"חולון":[32.015,34.787],"בת ים":[32.02,34.75],"רמת גן":[32.07,34.824],"גבעתיים":[32.072,34.81],"באר שבע":[31.252,34.791],"אשקלון":[31.668,34.571],"נתיבות":[31.423,34.588],"אופקים":[31.314,34.62],"שדרות":[31.525,34.596],"קריית גת":[31.61,34.764],"קריית מלאכי":[31.731,34.746],"צפת":[32.965,35.496],"טבריה":[32.79,35.53],"עפולה":[32.607,35.289],"נהריה":[33.005,35.098],"עכו":[32.927,35.082],"כרמיאל":[32.914,35.296],"רכסים":[32.748,35.098],"חדרה":[32.434,34.919],"הרצליה":[32.165,34.843],"רעננה":[32.184,34.871],"כפר סבא":[32.175,34.907],"הוד השרון":[32.15,34.888],"לוד":[31.951,34.888],"רמלה":[31.929,34.866],"מודיעין-מכבים-רעות":[31.898,35.01],"גבעת זאב":[31.86,35.17],"עמנואל":[32.162,35.135],"ערד":[31.258,35.212],"אילת":[29.558,34.948],"דימונה":[31.07,35.033],"חריש":[32.46,35.043],"יבנה":[31.878,34.739],"קריית אתא":[32.806,35.106],"קריית שמונה":[33.207,35.57],"בית שאן":[32.497,35.497],"מעלה אדומים":[31.777,35.298]};
$("#nearBtn").addEventListener("click",()=>{if(!navigator.geolocation)return toast("הדפדפן לא תומך באיתור מיקום");const b=$("#nearBtn");b.disabled=true;
  navigator.geolocation.getCurrentPosition(({coords:c})=>{b.disabled=false;const have=new Set(uniq("city"));const l=Object.entries(CITY_POS).filter(([n])=>have.has(n)).map(([n,[a,o]])=>[n,Math.hypot((a-c.latitude)*111,(o-c.longitude)*94)]).sort((a,b)=>a[1]-b[1]);if(!l.length||l[0][1]>60)return toast("לא נמצאה עיר קרובה ברשימה");F.city=l[0][0];showFilters();render();toast("מוצגות חנויות ב"+l[0][0])},()=>{b.disabled=false;toast("המיקום לא התקבל. אפשר לבחור עיר מהרשימה")},{timeout:10000,maximumAge:6e5})});

/* ===== חנויות חדשות מאז הביקור הקודם ===== */
function renderNewCity(){const last=LS.get("lastVisit",""),c=profile.city;lsSet("lastVisit",isoDay());if(!last||!c)return;
  const n=new Set(DATA.filter(d=>d.since&&d.since>last&&(d.city===c||(d.cities||[]).includes(c))&&(!mine.size||mine.has(d.card))).map(d=>gkey(d.name))).size;
  if(n)$("#alerts").insertAdjacentHTML("afterend",`<div class="alert good"><b>${n===1?"נוספה חנות חדשה":`נוספו ${n} חנויות חדשות`} ב${esc(c)}</b> מאז הביקור הקודם <button class="btn mini" type="button" id="showNew">הצגה</button></div>`);
  $("#showNew")?.addEventListener("click",()=>{F.isNew=true;F.city=c;showFilters();render();$("#results").scrollIntoView({behavior:"smooth"})})}
renderAds();

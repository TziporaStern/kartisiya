/* ===== פרסומות: התצוגה. משותף לאתר ולדף הניהול. הנתונים: ads/ads.json ===== */
const AD_SLOTS={wide:"באנר רחב, מתחת לתוצאות",side:"ריבוע, ליד הסינון",feed:"כרטיס בתוך התוצאות"};
const AD_ART={
 none:"",
 launch:`<svg viewBox="0 0 220 120" aria-hidden="true"><g fill="none" stroke="var(--ad-accent)" stroke-width="3" stroke-linecap="round"><path d="M14 98h30M24 84h26M8 70h34" opacity=".55"/></g><g transform="rotate(-14 130 60)"><rect x="62" y="26" width="136" height="74" rx="12" fill="var(--ad-accent)"/><circle cx="62" cy="63" r="11" fill="var(--ad-bg)"/><circle cx="198" cy="63" r="11" fill="var(--ad-bg)"/><path d="M104 32v62" stroke="var(--ad-bg)" stroke-width="3" stroke-dasharray="6 7"/><text x="151" y="76" text-anchor="middle" font-size="38" font-weight="800" fill="var(--ad-bg)" font-family="Assistant,Arial,sans-serif">¼</text></g></svg>`,
 quarter:`<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44" fill="none" stroke="var(--ad-accent)" stroke-width="16" opacity=".22"/><path d="M60 16a44 44 0 0 1 44 44" fill="none" stroke="var(--ad-accent)" stroke-width="16"/><text x="60" y="73" text-anchor="middle" font-size="38" font-weight="800" fill="var(--ad-accent)" font-family="Assistant,Arial,sans-serif">¼</text></svg>`,
 shop:`<svg viewBox="0 0 140 110" aria-hidden="true"><path d="M20 44h100v54a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="var(--ad-fg)" opacity=".94"/><path d="M14 14h112l10 30H4z" fill="var(--ad-accent)"/><g fill="var(--ad-bg)" opacity=".28"><path d="M36 14h20l-4 30H28zM84 14h20l8 30H88z"/></g><rect x="32" y="58" width="42" height="28" rx="3" fill="var(--ad-bg)" opacity=".85"/><path d="M84 104V64a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v40" fill="var(--ad-accent)"/></svg>`,
 gift:`<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="16" y="52" width="88" height="56" rx="6" fill="var(--ad-accent)"/><rect x="10" y="38" width="100" height="20" rx="5" fill="var(--ad-fg)"/><path d="M60 38v70" stroke="var(--ad-bg)" stroke-width="10"/><path d="M60 38c-8-26-38-26-34-8 2 8 18 8 34 8zm0 0c8-26 38-26 34-8-2 8-18 8-34 8z" fill="none" stroke="var(--ad-accent)" stroke-width="6"/></svg>`,
 cart:`<svg viewBox="0 0 130 110" aria-hidden="true"><path d="M8 16h16l16 56h60l14-42H32" fill="none" stroke="var(--ad-accent)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="92" r="9" fill="var(--ad-fg)"/><circle cx="92" cy="92" r="9" fill="var(--ad-fg)"/></svg>`,
 percent:`<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 6l13 12 18-3 5 17 17 7-4 18 9 16-13 12-1 18-18 3-10 15-16-8-16 8-10-15-18-3-1-18L2 73l9-16-4-18 17-7 5-17 18 3z" fill="var(--ad-accent)"/><text x="60" y="76" text-anchor="middle" font-size="42" font-weight="800" fill="var(--ad-bg)" font-family="Assistant,Arial,sans-serif">%</text></svg>`};
const AD_ART_NAMES={none:"בלי איור",launch:"כרטיס ממריא",quarter:"רבע",shop:"חנות",gift:"מתנה",cart:"עגלה",percent:"אחוז"};
const adEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const adColor=(c,d)=>/^#[0-9a-f]{6}$/i.test(c||"")?c:d;
const adLink=u=>{u=String(u||"").trim();return /^https:\/\/[^\s"'<>]+$/i.test(u)||/^tel:[\d*+#-]{3,20}$/.test(u)||/^mailto:[^\s"'<>?&]+@[^\s"'<>?&]+$/.test(u)||u==="#ads"?u:""};
const adImg=p=>/^ads\/img\/[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|gif|svg)$/i.test(p||"")&&!p.includes("..")?p:"";
const adState=(a,day)=>!a.on?"off":a.start&&day<a.start?"future":a.end&&day>a.end?"ended":"live";
/* תוכן המודעה. imgSrc: תצוגה מקדימה של תמונה שעוד לא הועלתה */
function adHtml(a,slot,imgSrc){
  const src=imgSrc||adImg(a.img),link=adLink(a.link),label=`<span class="adlabel">פרסומת</span>`;
  const inner=a.kind==="image"?(src?`<img src="${adEsc(src)}" alt="${adEsc(a.alt||a.title)}" loading="lazy">`:""):`<span class="ad-art">${AD_ART[a.art]||""}</span><span class="ad-words"><b>${adEsc(a.title)}</b>${a.text?`<span>${adEsc(a.text)}</span>`:""}${a.cta?`<span class="ad-cta">${adEsc(a.cta)}</span>`:""}</span>`;
  if(!inner)return "";
  const attrs=`class="ad-box ad-${slot} ad-k-${a.kind==="image"?"image":"card"}" style="--ad-bg:${adColor(a.bg,"#123a7d")};--ad-fg:${adColor(a.fg,"#ffffff")};--ad-accent:${adColor(a.accent,"#f4b740")}" data-ad="${adEsc(a.id)}"`;
  if(link==="#ads")return `<button type="button" ${attrs} data-legal="ads">${label}${inner}</button>`;
  return link?`<a ${attrs} href="${adEsc(link)}" ${link.startsWith("https")?'target="_blank"':""} rel="noopener sponsored nofollow">${label}${inner}</a>`:`<div ${attrs}>${label}${inner}</div>`}
/* בחירה לפי משקל. מודעה של האתר עצמו מוצגת רק כשאין מודעה בתשלום */
function adPick(ads,slot,day,rnd=Math.random()){
  const live=ads.filter(a=>(a.slots||[]).includes(slot)&&adState(a,day)==="live"),paid=live.filter(a=>!a.house),l=paid.length?paid:live;
  let t=rnd*l.reduce((n,a)=>n+Math.max(1,+a.weight||1),0);
  for(const a of l){t-=Math.max(1,+a.weight||1);if(t<0)return a}return l[l.length-1]}

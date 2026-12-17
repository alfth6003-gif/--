/* إعدادات قاعدة البيانات السحابية (Supabase)
   ضع رابط المشروع والمفتاح العام anon هنا بعد إنشاء المشروع.
   لا تضع service_role key أو كلمة مرور الإدارة في هذا الملف.
*/
const SUPABASE_URL = "https://crwdglbzaqwycbrvjdtq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__SpHxeKC8s5fQUlTLZCiaQ_gJ2cFuW_";
const CLOUD_TABLE = "league_state";
const CLOUD_ROW_ID = 1;
// لا تحفظ رمز الإدارة في هذا الملف؛ يتحقق منه الخادم فقط.
let adminCodeForSave = "";

const teams = [
  {id:"elite", name:"نخبة الفتح (U15)", age:"الثاني والثالث متوسط", count:12},
  {id:"champions", name:"أبطال الفتح (U13)", age:"الأول متوسط", count:12},
  {id:"cubs1", name:"أشبال الفتح 1 (U12)", age:"سادس ابتدائي", count:12},
  {id:"cubs2", name:"أشبال الفتح 2 (U12)", age:"خامس ابتدائي", count:9}
];
const STORAGE_KEY = "alfath-school-league-v3";
const LEGACY_STORAGE_KEY = "alfath-school-league-v2";
const OLDER_STORAGE_KEY = "alfath-school-league-v1";
const DEFAULT_COLUMNS = [
  {key:"team",label:"الفريق الأول"},{key:"opponent",label:"الفريق الثاني"},
  {key:"date",label:"التاريخ"},{key:"time",label:"الوقت"},
  {key:"score",label:"النتيجة"},{key:"winner",label:"الفائز"}
];
let selectedTeam = teams[0].id;
let editing = false;
let adminUnlocked = false;
let schedules = loadData();
let supabaseClient = null;
let cloudReady = false;
let cloudBusy = false;

function makeBlank(team){return {columns:DEFAULT_COLUMNS.map(c=>({...c})),matches:Array.from({length:team.count},()=>Object.fromEntries(DEFAULT_COLUMNS.map(c=>[c.key,c.key==="team"?team.name:""])))} }
function defaultData(){const d={};teams.forEach(t=>d[t.id]=makeBlank(t));return d}
function normalizeTeamData(raw,team){
  const fresh=makeBlank(team);
  if(Array.isArray(raw)){fresh.matches=fresh.matches.map((m,i)=>({...m,...(raw[i]||{})}));return fresh}
  if(raw&&typeof raw==="object"){
    if(Array.isArray(raw.columns)&&raw.columns.length)fresh.columns=raw.columns.map((c,i)=>({key:c.key||`custom_${i+1}`,label:c.label||`عمود ${i+1}`}));
    if(Array.isArray(raw.matches))fresh.matches=raw.matches.map(m=>{const row={};fresh.columns.forEach(c=>row[c.key]=m?.[c.key]??"");return row});
  }
  return fresh;
}
function normalizeAll(raw){const base={};teams.forEach(t=>base[t.id]=normalizeTeamData(raw?.[t.id],t));return base}
function loadData(){try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||localStorage.getItem(LEGACY_STORAGE_KEY)||localStorage.getItem(OLDER_STORAGE_KEY)||"null");if(saved)return normalizeAll(saved)}catch(e){console.warn("تعذر قراءة البيانات المحلية",e)}return defaultData()}
function escapeHTML(value){return String(value??"").replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("'","&#39;")}
function winnerFromScore(row){
  const raw=String(row.score??"").trim();
  const match=raw.match(/^\s*(\d+)\s*(?:\/|[-:–])\s*(\d+)\s*$/);
  if(!match)return null;
  const first=Number(match[1]),second=Number(match[2]);
  if(first===second)return null;
  return first>second?"team":"opponent";
}
function winnerLabel(row){const side=winnerFromScore(row);if(!side)return "";return String(row[side]|| (side==="team"?"الفريق الأول":"الفريق الثاني"));}
function renderCards(){
  document.getElementById("teamCards").innerHTML=teams.map((t,i)=>`<button class="team-card ${t.id===selectedTeam?"active":""}" data-team="${t.id}" type="button"><div class="team-top"><span class="team-mark">${["15","13","12","12"][i]}</span><span class="team-arrow">←</span></div><h3>${t.name}</h3><p>${t.age}</p><span class="match-count">${schedules[t.id].matches.length} مباراة في الجدول</span></button>`).join("");
  document.querySelectorAll(".team-card").forEach(btn=>btn.addEventListener("click",()=>{selectedTeam=btn.dataset.team;render();showTeamChangeNotice();document.getElementById("scheduleSection").scrollIntoView({behavior:"smooth",block:"start"})}));
}
function renderTable(){
  const team=teams.find(t=>t.id===selectedTeam),data=schedules[selectedTeam];
  document.getElementById("selectedTeamTitle").textContent=team.name;
  document.getElementById("selectedTeamSubtitle").textContent=team.age;
  const completed=data.matches.filter(m=>String(m.score||"").trim()!=="").length;
  document.getElementById("summary").textContent=`${data.matches.length} مباراة · ${completed} مكتملة`;
  const headCells=data.columns.map(c=>`<th><input class="column-name" data-col-label="${escapeHTML(c.key)}" value="${escapeHTML(c.label)}" ${editing?"":"disabled"} aria-label="اسم العمود">${editing&&data.columns.length>1?`<button class="delete-col" data-delete-col="${escapeHTML(c.key)}" type="button" title="حذف العمود">حذف العمود</button>`:""}</th>`).join("");
  document.getElementById("tableHead").innerHTML=`<tr><th>م</th>${headCells}${editing?"<th>إجراء</th>":""}</tr>`;
  document.getElementById("matchRows").innerHTML=data.matches.length?data.matches.map((row,i)=>{
    const winner=winnerFromScore(row);
    return `<tr><td class="row-number">${i+1}</td>${data.columns.map(c=>{
      const derived=c.key==="winner"?winnerLabel(row):row[c.key]||"";
      const isWinner=(c.key==="team"&&winner==="team")||(c.key==="opponent"&&winner==="opponent");
      const isDerived=c.key==="winner";
      return `<td class="${isWinner?"winner-cell":""}"><input class="cell-input ${isWinner?"winner-input":""} ${isDerived?"derived-input":""}" data-row="${i}" data-key="${escapeHTML(c.key)}" aria-label="${escapeHTML(c.label)}" placeholder="${escapeHTML(c.label)}" value="${escapeHTML(derived)}" ${editing&&!isDerived?"":"disabled"} ${isDerived?'title="يُحدد تلقائيًا من النتيجة"':''}></td>`;
    }).join("")}${editing?`<td><button class="delete-row" data-delete-row="${i}" type="button">حذف الصف</button></td>`:""}</tr>`;
  }).join(""):`<tr><td colspan="${data.columns.length+2}" class="empty-state">لا توجد مباريات في الجدول. اضغط «إضافة مباراة» لإضافة مباراة جديدة.</td></tr>`;
  document.querySelectorAll(".cell-input:not(.derived-input)").forEach(input=>input.addEventListener("input",e=>{const i=Number(e.target.dataset.row),key=e.target.dataset.key;schedules[selectedTeam].matches[i][key]=e.target.value;if(key==="score"||key==="team"||key==="opponent")refreshRowResult(i);updateStats()}));
  document.querySelectorAll(".column-name").forEach(input=>input.addEventListener("change",e=>{const col=data.columns.find(c=>c.key===e.target.dataset.colLabel);if(col){col.label=e.target.value.trim()||"عمود جديد";renderTable()}}));
  document.querySelectorAll("[data-delete-row]").forEach(btn=>btn.addEventListener("click",()=>{if(confirm("هل تريد حذف هذا الصف؟")){data.matches.splice(Number(btn.dataset.deleteRow),1);render()}}));
  document.querySelectorAll("[data-delete-col]").forEach(btn=>btn.addEventListener("click",()=>{if(data.columns.length<=1)return;if(confirm("سيتم حذف العمود وبياناته من جميع الصفوف. هل تريد المتابعة؟")){data.columns=data.columns.filter(c=>c.key!==btn.dataset.deleteCol);render()}}));
}
function refreshRowResult(index){
  const row=schedules[selectedTeam].matches[index],winner=winnerFromScore(row);
  const tr=document.querySelectorAll("#matchRows tr")[index];if(!tr)return;
  schedules[selectedTeam].columns.forEach((c,cellIndex)=>{
    const td=tr.children[cellIndex+1],input=td?.querySelector("input");if(!input)return;
    const isWinner=(c.key==="team"&&winner==="team")||(c.key==="opponent"&&winner==="opponent");
    td.classList.toggle("winner-cell",isWinner);input.classList.toggle("winner-input",isWinner);
    if(c.key==="winner")input.value=winnerLabel(row);
  });
}
function showTeamChangeNotice(){const notice=document.getElementById("teamChangeNotice"),team=teams.find(t=>t.id===selectedTeam);notice.textContent=`↓ تم تحديث جدول ${team.name} — جدول المباريات بالأسفل`;notice.hidden=false;notice.classList.remove("notice-pop");void notice.offsetWidth;notice.classList.add("notice-pop");window.clearTimeout(showTeamChangeNotice.timer);showTeamChangeNotice.timer=window.setTimeout(()=>{notice.hidden=true},4200)}
function updateStats(){const all=teams.reduce((n,t)=>n+schedules[t.id].matches.length,0),played=teams.reduce((n,t)=>n+schedules[t.id].matches.filter(m=>String(m.score||"").trim()!=="").length,0);document.getElementById("teamStat").textContent=teams.length;document.getElementById("matchStat").textContent=all;document.getElementById("playedStat").textContent=played}
function render(){renderCards();renderTable();updateStats();document.body.classList.toggle("editing",editing);document.getElementById("loginToggle").hidden=adminUnlocked;document.getElementById("editToggle").hidden=!adminUnlocked;document.getElementById("logoutBtn").hidden=!adminUnlocked;document.getElementById("editToggle").textContent=editing?"✓ إنهاء التعديل":"بدء التعديل";document.getElementById("editActions").hidden=!editing;document.getElementById("tableTools").hidden=!editing;document.getElementById("editHint").textContent=editing?"عدّلي البيانات أو أضيفي واحذفي الصفوف والأعمدة، ثم اضغطي حفظ التعديلات.":"جداول الدوري متاحة للاطلاع.";}
function isCloudConfigured(){return SUPABASE_URL.startsWith("https://")&&!SUPABASE_URL.includes("YOUR_SUPABASE")&&SUPABASE_ANON_KEY.length>20&&!SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")}
async function initCloud(){
  if(!isCloudConfigured()||!window.supabase){setCloudStatus("الحفظ المحلي مفعّل — يلزم إعداد قاعدة البيانات للمزامنة",false);return}
  try{
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
    const {data,error}=await supabaseClient.from(CLOUD_TABLE).select("data").eq("id",CLOUD_ROW_ID).maybeSingle();
    if(error)throw error;
    if(data?.data){schedules=normalizeAll(data.data);localStorage.setItem(STORAGE_KEY,JSON.stringify(schedules));render()}
    cloudReady=true;setCloudStatus("متصل — البيانات السحابية مفعّلة",true);
    supabaseClient.channel("league-live-updates").on("postgres_changes",{event:"UPDATE",schema:"public",table:CLOUD_TABLE,filter:`id=eq.${CLOUD_ROW_ID}`},payload=>{
      if(!editing&&payload.new?.data){schedules=normalizeAll(payload.new.data);localStorage.setItem(STORAGE_KEY,JSON.stringify(schedules));render();showTeamChangeNotice()}
    }).subscribe();
  }catch(error){console.error("Cloud init error",error);setCloudStatus("تعذر الاتصال بالسحابة — تحقق من إعداد قاعدة البيانات",false)}
}
function setCloudStatus(message,online){let el=document.getElementById("cloudStatus");if(!el){el=document.createElement("p");el.id="cloudStatus";el.className="cloud-status";document.querySelector(".notice")?.before(el)}el.textContent=message;el.classList.toggle("online",!!online)}
async function callAdminFunction(action, code, data){
  const response = await fetch(`${SUPABASE_URL}/functions/v1/admin-save`, {
    method: "POST",
    headers: {"Content-Type":"application/json", "apikey":SUPABASE_ANON_KEY},
    body: JSON.stringify({action, code, data})
  });
  const result = await response.json().catch(()=>({}));
  if(!response.ok || result.error) throw new Error(result.error || `HTTP ${response.status}`);
  return result;
}
async function saveAll(){
  if(!cloudReady){alert("قاعدة البيانات غير متصلة بعد. أكمل إعداد Supabase أولاً.");return}
  if(!adminCodeForSave){alert("انتهت جلسة الإدارة. افتح القفل وأدخل الرمز مجددًا.");return}
  const button=document.getElementById("saveBtn");button.disabled=true;button.textContent="جارٍ الحفظ...";
  try{
    await callAdminFunction("save", adminCodeForSave, schedules);
    localStorage.setItem(STORAGE_KEY,JSON.stringify(schedules));
    alert("تم حفظ التعديلات سحابيًا بنجاح. ستظهر للجميع عند فتح الموقع.");
  }catch(e){console.error(e);alert("تعذر الحفظ السحابي: "+e.message+". تأكد من نشر وظيفة admin-save وإعداد قاعدة البيانات.")}
  finally{button.disabled=false;button.textContent="حفظ التعديلات"}
}

const loginOverlay=document.getElementById("loginOverlay");
document.getElementById("loginToggle").addEventListener("click",()=>{loginOverlay.hidden=false;document.getElementById("adminPassword").focus()});
document.getElementById("loginClose").addEventListener("click",()=>{loginOverlay.hidden=true;document.getElementById("loginError").hidden=true});
document.getElementById("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const entered=document.getElementById("adminPassword").value;
  const submit=e.currentTarget.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent="جارٍ التحقق...";
  try{
    await callAdminFunction("verify", entered);
    adminCodeForSave=entered;adminUnlocked=true;editing=true;loginOverlay.hidden=true;
    document.getElementById("adminPassword").value="";document.getElementById("loginError").hidden=true;render();
  }catch(error){document.getElementById("loginError").textContent="رمز الدخول غير صحيح أو لم تُجهّز وظيفة الإدارة بعد.";document.getElementById("loginError").hidden=false;document.getElementById("adminPassword").select()}
  finally{submit.disabled=false;submit.textContent="دخول لوحة التحكم"}
});
document.getElementById("editToggle").addEventListener("click",()=>{if(!adminUnlocked)return;editing=!editing;render()});
document.getElementById("logoutBtn").addEventListener("click",()=>{adminUnlocked=false;editing=false;adminCodeForSave="";render()});
document.getElementById("addRowBtn").addEventListener("click",()=>{const d=schedules[selectedTeam],team=teams.find(t=>t.id===selectedTeam),row={};d.columns.forEach(c=>row[c.key]=c.key==="team"?team.name:"");d.matches.push(row);render()});
document.getElementById("addColumnBtn").addEventListener("click",()=>{const d=schedules[selectedTeam],key=`custom_${Date.now()}`;const label=prompt("اكتب اسم العمود الجديد:","ملاحظات");if(label===null)return;d.columns.push({key,label:label.trim()||"عمود جديد"});d.matches.forEach(row=>row[key]="");render()});
document.getElementById("saveBtn").addEventListener("click",saveAll);
document.getElementById("exportBtn").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(schedules,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="alfath-league-data.json";a.click();URL.revokeObjectURL(url)});
document.getElementById("importFile").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const imported=JSON.parse(await file.text());schedules=normalizeAll(imported);render();alert("تم استيراد البيانات. اضغط حفظ التعديلات لتثبيتها.")}catch(err){alert("تعذر قراءة الملف. تأكد أنه ملف بيانات الدوري.")}e.target.value=""});
render();
initCloud();

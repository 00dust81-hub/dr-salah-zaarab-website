(function(){
"use strict";
var POSTS="salah_site_posts_v1",OWNER="salah_site_owner_v1",SESSION="salah_site_session_v1",MEMBERS="salah_site_members_v1",MEMBER_SESSION="salah_site_member_session_v1";
var MAX_FILE=2*1024*1024;
function ico(p){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'}
var SECTIONS=[
 {key:"lectures",name:"المحاضرات",hint:"انشر محاضرة بنص أو فيديو",icon:ico('<path d="M12 3v3M5 21h14M6 21v-8a6 6 0 0 1 12 0v8"/><circle cx="12" cy="10" r="2"/>')},
 {key:"sermons",name:"الخطب",hint:"انشر خطبة جمعة أو موعظة",icon:ico('<path d="M4 21h16M6 21V10l6-6 6 6v11M10 21v-6h4v6"/>')},
 {key:"lessons",name:"الدروس والسلاسل",hint:"انشر درسًا أو سلسلة علمية",icon:ico('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>')},
 {key:"articles",name:"المقالات",hint:"انشر مقالًا جديدًا",icon:ico('<path d="M6 2h9l5 5v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/>')},
 {key:"people",name:"مقالات الناس",hint:"مقالات تظهر في الرئيسية",icon:ico('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5a3.5 3.5 0 0 1 0 6.6M18.5 15.4c1.6.7 2.7 2.2 3 4.6"/>')},
 {key:"books",name:"الكتب والمؤلفات",hint:"أضف كتابًا أو ملف PDF",icon:ico('<path d="M5 3h14v18H5z"/><path d="M9 3v18M12 8h4"/>')},
 {key:"fatwas",name:"الفتاوى",hint:"انشر فتوى أو جوابًا",icon:ico('<path d="M12 3v18M5 21h14M12 6l-5 1 5-1 5 1M7 7l-2.5 6a3.5 3.5 0 0 0 5 0L7 7zM17 7l-2.5 6a3.5 3.5 0 0 0 5 0L17 7z"/>')},
 {key:"audio",name:"الصوتيات",hint:"انشر تسجيلًا صوتيًا",icon:ico('<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>')},
 {key:"video",name:"المرئيات",hint:"انشر فيديو من يوتيوب",icon:ico('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>')},
 {key:"news",name:"الأخبار والمواعيد",hint:"انشر خبرًا أو موعدًا",icon:ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>')},
 {key:"photos",name:"الصور",hint:"ارفع صورة جديدة",icon:ico('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 18l5-5 4 4 3-3 6 6"/>')},
 {key:"faq",name:"الأسئلة الشائعة",hint:"أضف سؤالًا وجوابه",icon:ico('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5A2.5 2.5 0 1 1 12 12.5V14M12 17.5h.01"/>')},
 {key:"bio",name:"السيرة الذاتية",hint:"أضف تحديثًا للسيرة",icon:ico('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>')},
 {key:"contact",name:"اتصل بنا",hint:"انشر إعلان تواصل",icon:ico('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>')}
];
function load(){try{return JSON.parse(localStorage.getItem(POSTS))||[]}catch(e){return[]}}
function save(p){localStorage.setItem(POSTS,JSON.stringify(p))}
function esc(s){return String(s||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var DEFAULT_ARTICLES=[
 {title:"وقفات تربوية مع سورة الحجرات",cat:"تربية قرآنية",body:"تأخذنا سورة الحجرات في رحلة تربوية رفيعة لبناء المجتمع المؤمن على أسس الأدب مع الله ورسوله، وحسن الظن، وإصلاح ذات البين، حتى تستقيم العلاقات وتسمو الأخلاق."},
 {title:"معاني الثبات والأمل في آيات القرآن الكريم",cat:"خواطر إيمانية",body:"في آيات القرآن الكريم نور يهدي القلوب في أوقات الشدة، ومعانٍ عظيمة للثبات على الحق وحسن الظن بالله، تفتح للإنسان باب الأمل والطمأنينة مهما اشتدت الابتلاءات."}
];
function articleCard(a){
  var eye=ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>');
  return '<article class="article-card"><span class="article-cat">'+esc(a.cat||"مقالات")+'</span><h3>'+esc(a.title)+'</h3><p>'+esc(a.body||"")+'</p>'+
   '<a class="article-read" href="articles.html">اقرأ المقال ←<span class="article-eye" aria-hidden="true">'+eye+'</span></a></article>';
}
function combinedArticles(){
  var local=load().filter(function(p){return p.section==="articles"||p.section==="people"})
    .map(function(p){return{title:p.title,cat:p.section==="people"?"مقالات الناس":"المقالات",body:p.body||""}});
  var seen={};local.forEach(function(a){seen[a.title]=1});
  return local.concat(DEFAULT_ARTICLES.filter(function(a){return !seen[a.title]}));
}
function renderArticles(){
  var home=document.querySelector("[data-home-articles]");
  if(home)home.innerHTML=combinedArticles().slice(0,4).map(articleCard).join("");
  var grid=document.querySelector("[data-articles-grid]");
  if(grid)grid.innerHTML=combinedArticles().map(articleCard).join("");
}
function initSiteDrawer(){
  var drawer=document.getElementById("siteDrawer");if(!drawer)return;
  var backdrop=document.querySelector(".site-drawer-backdrop");
  var openBtn=document.querySelector("[data-site-drawer-open]");
  function open(){drawer.classList.add("open");drawer.setAttribute("aria-hidden","false");
    if(backdrop)backdrop.hidden=false;document.body.classList.add("site-drawer-open");
    if(openBtn)openBtn.setAttribute("aria-expanded","true");}
  function close(){drawer.classList.remove("open");drawer.setAttribute("aria-hidden","true");
    if(backdrop)backdrop.hidden=true;document.body.classList.remove("site-drawer-open");
    if(openBtn)openBtn.setAttribute("aria-expanded","false");}
  if(openBtn)openBtn.addEventListener("click",open);
  drawer.querySelectorAll("[data-site-drawer-close]").forEach(function(b){b.addEventListener("click",close)});
  if(backdrop)backdrop.addEventListener("click",close);
  document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  var page=(location.pathname.split("/").pop()||"index.html");
  drawer.querySelectorAll(".site-drawer-item").forEach(function(a){
    if(a.getAttribute("href")===page)a.classList.add("active");
    a.addEventListener("click",close);
  });
}
function ytId(url){
  var m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return m?m[1]:"";
}
function mediaHtml(p){
  var h="",id=ytId(p.video);
  if(id)h+='<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/'+id+'" title="'+esc(p.title)+'" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
  else if(p.video)h+='<p><a class="btn" href="'+esc(p.video)+'" target="_blank" rel="noopener">مشاهدة الفيديو</a></p>';
  if(p.fileData){
    if(/^data:image\//.test(p.fileData))h+='<img class="post-img" src="'+p.fileData+'" alt="'+esc(p.title)+'">';
    else if(/^data:audio\//.test(p.fileData))h+='<audio controls src="'+p.fileData+'" style="width:100%"></audio>';
    else if(/^data:video\//.test(p.fileData))h+='<video controls src="'+p.fileData+'" style="width:100%;border-radius:12px"></video>';
    else h+='<p><a class="btn" href="'+p.fileData+'" download="'+esc(p.fileName||"ملف")+'">تنزيل الملف: '+esc(p.fileName||"")+'</a></p>';
  }
  return h;
}
function postHtml(p){
  var link=p.link?'<p><a class="btn" href="'+esc(p.link)+'" target="_blank" rel="noopener">فتح الرابط</a></p>':"";
  return '<article class="post"><h3>'+esc(p.title)+'</h3><div class="meta">'+esc(p.date)+'</div>'+
    (p.body?'<p>'+esc(p.body).replace(/\n/g,"<br>")+'</p>':"")+mediaHtml(p)+link+'</article>';
}
function render(){
  renderArticles();
  var posts=load();
  document.querySelectorAll(".local-posts").forEach(function(box){
    var sec=box.getAttribute("data-section");
    var mine=posts.filter(function(p){return p.section===sec});
    box.innerHTML=mine.map(postHtml).join("");
    var empty=document.querySelector('[data-empty-for="'+sec+'"]');
    if(empty)empty.style.display=mine.length?"none":"";
  });
}
async function hash(text){
  if(window.crypto&&crypto.subtle){
    var buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,"0")}).join("");
  }
  var h=0;for(var i=0;i<text.length;i++){h=(h*31+text.charCodeAt(i))>>>0}return "h"+h;
}
/* ---------- Dashboard ---------- */
var currentSection=null,editingIndex=-1;
function showPanel(on){
  var panel=document.getElementById("panel"),form=document.getElementById("authCard");
  if(panel)panel.classList.toggle("open",!!on);
  if(form)form.style.display=on?"none":"";
  var mp=document.getElementById("memberPanel");if(mp&&on)mp.hidden=true;
  var wrap=document.getElementById("loginWrap");
  if(wrap)wrap.classList.toggle("wide",!!on);
  document.body.classList.toggle("panel-open",!!on);
  if(on)showDashHome(); else closeDrawer();
}
function counts(){
  var c={};load().forEach(function(p){c[p.section]=(c[p.section]||0)+1});return c;
}
function showDashHome(){
  currentSection=null;
  var home=document.getElementById("dashHome"),sec=document.getElementById("dashSection");
  if(home)home.hidden=false; if(sec)sec.hidden=true;
  var c=counts(),total=load().length;
  var title=document.getElementById("dashTitle");if(title)title.textContent="نظرة عامة";
  var stats=document.getElementById("dashStats");
  if(stats)stats.innerHTML=
    '<div class="stat"><span class="sicon">'+ico('<path d="M6 2h9l5 5v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/>')+'</span><b>'+total+'</b><span>منشور على هذا الجهاز</span></div>'+
    '<div class="stat"><span class="sicon">'+ico('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>')+'</span><b>'+SECTIONS.length+'</b><span>قسمًا في الموقع</span></div>'+
    '<div class="stat"><span class="sicon">'+ico('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>')+'</span><b>'+SECTIONS.filter(function(s){return c[s.key]}).length+'</b><span>قسمًا فيه محتوى</span></div>';
  var shortcuts=document.getElementById("dashShortcuts");
  if(shortcuts){
    shortcuts.innerHTML=SECTIONS.map(function(s){
      return '<button type="button" class="dash-shortcut" data-open="'+s.key+'"><span class="ticon">'+s.icon+'</span><b>'+s.name+'</b><span class="count">'+(c[s.key]||0)+'</span></button>';
    }).join("");
    shortcuts.querySelectorAll("[data-open]").forEach(function(b){
      b.onclick=function(){openSection(b.getAttribute("data-open"))};
    });
  }
  buildDrawer(c);
  window.scrollTo({top:0});
}
function buildDrawer(c){
  c=c||counts();
  var list=document.getElementById("drawerList");if(!list)return;
  list.innerHTML=SECTIONS.map(function(s){
    return '<button type="button" class="drawer-item'+(currentSection&&currentSection.key===s.key?' active':'')+'" data-open="'+s.key+'"><span class="dicon">'+s.icon+'</span><span class="dtext"><b>'+s.name+'</b><small>'+s.hint+'</small></span><span class="count">'+(c[s.key]||0)+' منشور</span></button>';
  }).join("");
  list.querySelectorAll("[data-open]").forEach(function(b){
    b.onclick=function(){openSection(b.getAttribute("data-open"))};
  });
  var ov=document.getElementById("dashOverview");
  if(ov)ov.classList.toggle("active",!currentSection);
}
function openDrawer(){
  buildDrawer();
  var d=document.getElementById("dashDrawer"),o=document.getElementById("drawerOverlay");
  if(d){d.classList.add("open");d.setAttribute("aria-hidden","false")}
  if(o)o.hidden=false;
  document.body.classList.add("drawer-open");
}
function closeDrawer(){
  var d=document.getElementById("dashDrawer"),o=document.getElementById("drawerOverlay");
  if(d){d.classList.remove("open");d.setAttribute("aria-hidden","true")}
  if(o)o.hidden=true;
  document.body.classList.remove("drawer-open");
}
function openSection(key){
  var s=SECTIONS.filter(function(x){return x.key===key})[0];if(!s)return;
  currentSection=s;
  closeDrawer();
  document.getElementById("dashHome").hidden=true;
  document.getElementById("dashSection").hidden=false;
  document.getElementById("secIcon").innerHTML=s.icon;
  document.getElementById("secName").textContent=s.name;
  document.getElementById("secHint").textContent=s.hint+"، ويظهر المنشور في صفحة «"+s.name+"» بالموقع على هذا الجهاز";
  var title=document.getElementById("dashTitle");if(title)title.textContent=s.name;
  var postsTitle=document.getElementById("secPostsTitle");if(postsTitle)postsTitle.textContent="المنشورات الحالية في قسم "+s.name;
  var toggleReg=document.getElementById("toggleRegPass");
  if(toggleReg)toggleReg.onclick=function(){
    var pw=document.getElementById("regPassword");if(!pw)return;
    var show=pw.type==="password";
    pw.type=show?"text":"password";
    toggleReg.setAttribute("aria-pressed",show?"true":"false");
    toggleReg.setAttribute("aria-label",show?"إخفاء كلمة المرور":"إظهار كلمة المرور");
  };
  var search=document.getElementById("postSearch");if(search)search.value="";
  resetEdit();buildDrawer();
  document.getElementById("postOk").textContent="";
  document.getElementById("postErr").textContent="";
  renderSecPosts();
  window.scrollTo({top:0});
}
function resetEdit(){
  editingIndex=-1;
  var pf=document.getElementById("postForm");if(pf)pf.reset();
  var t=document.getElementById("postFormTitle");if(t)t.textContent="إضافة محتوى جديد";
  var btn=document.getElementById("publishBtn");
  if(btn){var sp=btn.querySelector("span");if(sp)sp.textContent="نشر الآن";}
  var cancel=document.getElementById("cancelEdit");if(cancel)cancel.hidden=true;
  clearFilePreview();
}
function clearFilePreview(){
  var pv=document.getElementById("filePreview");
  if(pv){pv.hidden=true;pv.innerHTML="";}
}
function renderSecPosts(){
  var box=document.getElementById("secPosts");if(!box||!currentSection)return;
  var qEl=document.getElementById("postSearch");
  var q=qEl?qEl.value.trim():"";
  var posts=load(),mine=[];
  posts.forEach(function(p,i){
    if(p.section===currentSection.key&&(!q||String(p.title||"").indexOf(q)>-1))mine.push({p:p,i:i});
  });
  box.innerHTML=mine.length?mine.map(function(x){
    var badges='<div class="post-badges"><span>'+esc(x.p.date)+'</span>'+
      (x.p.video?'<span>فيديو</span>':"")+(x.p.link?'<span>رابط</span>':"")+
      (x.p.fileData?'<span>'+esc(x.p.fileName||"ملف مرفق")+'</span>':"")+'</div>';
    return '<div class="post"><h3>'+esc(x.p.title)+'</h3>'+badges+
      (x.p.body?'<p>'+esc(x.p.body).replace(/\n/g,"<br>")+'</p>':"")+mediaHtml(x.p)+
      (x.p.link?'<p><a class="btn" href="'+esc(x.p.link)+'" target="_blank" rel="noopener">فتح الرابط</a></p>':"")+
      '<div class="post-actions"><button class="edit-btn" data-edit="'+x.i+'" type="button">تعديل</button>'+
      '<button class="del-btn" data-del="'+x.i+'" type="button">حذف</button></div></div>';
  }).join(""):'<div class="empty"><div class="eicon">'+ico('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>')+'</div><p>'+(q?"لا توجد منشورات مطابقة لبحثك في هذا القسم":"لا توجد منشورات في هذا القسم بعد")+'</p></div>';
  box.querySelectorAll("[data-del]").forEach(function(b){
    b.onclick=function(){
      if(!confirm("هل تريد حذف هذا المنشور؟"))return;
      var p=load();p.splice(+b.getAttribute("data-del"),1);save(p);
      if(editingIndex===+b.getAttribute("data-del"))resetEdit();
      renderSecPosts();render();
    };
  });
  box.querySelectorAll("[data-edit]").forEach(function(b){
    b.onclick=function(){
      var idx=+b.getAttribute("data-edit"),post=load()[idx];if(!post)return;
      editingIndex=idx;
      document.getElementById("pTitle").value=post.title||"";
      document.getElementById("pBody").value=post.body||"";
      document.getElementById("pVideo").value=post.video||"";
      document.getElementById("pLink").value=post.link||"";
      var fi=document.getElementById("pFile");if(fi)fi.value="";
      clearFilePreview();
      if(post.fileName){
        var pv=document.getElementById("filePreview");
        if(pv){pv.hidden=false;pv.textContent="الملف الحالي: "+post.fileName+" — اختر ملفًا جديدًا لاستبداله";}
      }
      var t=document.getElementById("postFormTitle");if(t)t.textContent="تعديل المنشور";
      var btn=document.getElementById("publishBtn");
      if(btn){var sp=btn.querySelector("span");if(sp)sp.textContent="حفظ التعديل";}
      var cancel=document.getElementById("cancelEdit");if(cancel)cancel.hidden=false;
      document.getElementById("postOk").textContent="";
      document.getElementById("postErr").textContent="";
      var form=document.getElementById("postForm");
      if(form)form.scrollIntoView({behavior:"smooth",block:"start"});
      document.getElementById("pTitle").focus();
    };
  });
}
function loadMembers(){try{return JSON.parse(localStorage.getItem(MEMBERS))||{}}catch(e){return{}}}
function saveMembers(m){localStorage.setItem(MEMBERS,JSON.stringify(m))}
var FAV_ITEMS=[
 {key:"books",name:"الكتب والمؤلفات",href:"books.html"},
 {key:"articles",name:"المقالات والكتابات العلمية",href:"articles.html"},
 {key:"lectures",name:"المحاضرات",href:"lectures.html"},
 {key:"sermons",name:"الخطب",href:"sermons.html"}
];
function showMember(email){
  var members=loadMembers(),m=members[email];if(!m)return false;
  var auth=document.getElementById("authCard"),mp=document.getElementById("memberPanel"),panel=document.getElementById("panel");
  if(auth)auth.style.display="none";
  if(panel)panel.classList.remove("open");
  if(mp)mp.hidden=false;
  document.body.classList.remove("panel-open");
  var w=document.getElementById("memberWelcome");if(w)w.textContent="مرحباً بك، "+m.name;
  var n=document.getElementById("memberName");if(n)n.textContent=m.name;
  var e=document.getElementById("memberEmail");if(e)e.textContent=email;
  renderFavs(email);
  window.scrollTo({top:0});
  return true;
}
function renderFavs(email){
  var box=document.getElementById("memberFavs");if(!box)return;
  var members=loadMembers(),m=members[email]||{},favs=m.favs||[];
  box.innerHTML=FAV_ITEMS.map(function(it){
    var on=favs.indexOf(it.key)>-1;
    return '<div class="member-fav"><a href="'+it.href+'">'+it.name+'</a>'+
     '<button type="button" class="fav-btn'+(on?" on":"")+'" data-fav="'+it.key+'" aria-pressed="'+on+'">'+(on?"محفوظة في المفضلة":"حفظ في المفضلة")+'</button></div>';
  }).join("");
  box.querySelectorAll("[data-fav]").forEach(function(b){
    b.onclick=function(){
      var ms=loadMembers(),mm=ms[email];if(!mm)return;
      mm.favs=mm.favs||[];var k=b.getAttribute("data-fav"),i=mm.favs.indexOf(k);
      if(i>-1)mm.favs.splice(i,1);else mm.favs.push(k);
      saveMembers(ms);renderFavs(email);
    };
  });
}
document.addEventListener("DOMContentLoaded",function(){
  render();
  initSiteDrawer();
  var form=document.getElementById("loginForm");
  if(sessionStorage.getItem(SESSION)==="1"&&document.getElementById("panel"))showPanel(true);
  else{
    var ms=localStorage.getItem(MEMBER_SESSION);
    if(ms&&document.getElementById("memberPanel"))showMember(ms);
  }
  var tabL=document.getElementById("tabLogin"),tabR=document.getElementById("tabRegister");
  var regForm=document.getElementById("registerForm");
  function setTab(reg){
    if(tabL){tabL.classList.toggle("active",!reg);tabL.setAttribute("aria-selected",reg?"false":"true");}
    if(tabR){tabR.classList.toggle("active",reg);tabR.setAttribute("aria-selected",reg?"true":"false");}
    if(form)form.hidden=!!reg;
    if(regForm)regForm.hidden=!reg;
  }
  if(tabL)tabL.onclick=function(){setTab(false)};
  if(tabR)tabR.onclick=function(){setTab(true)};
  if(form)form.addEventListener("submit",async function(e){
    e.preventDefault();
    var email=document.getElementById("email").value.trim().toLowerCase();
    var pass=document.getElementById("password").value;
    var err=document.getElementById("loginErr");err.textContent="";
    if(!email||!pass){err.textContent="أدخل البريد الإلكتروني وكلمة المرور.";return;}
    var digest=await hash(email+"|"+pass);
    var owner=null;try{owner=JSON.parse(localStorage.getItem(OWNER))}catch(x){}
    if(owner&&owner.email===email&&owner.hash===digest){
      sessionStorage.setItem(SESSION,"1");showPanel(true);return;
    }
    var members=loadMembers();
    if(members[email]){
      if(members[email].hash!==digest){err.textContent="البريد الإلكتروني أو كلمة المرور غير صحيحة.";return;}
      localStorage.setItem(MEMBER_SESSION,email);showMember(email);return;
    }
    if(!owner){
      localStorage.setItem(OWNER,JSON.stringify({email:email,hash:digest}));
      sessionStorage.setItem(SESSION,"1");showPanel(true);return;
    }
    err.textContent="لا يوجد حساب بهذا البريد الإلكتروني. أنشئ حساباً جديداً من تبويب إنشاء حساب جديد.";
  });
  if(regForm)regForm.addEventListener("submit",async function(e){
    e.preventDefault();
    var name=document.getElementById("regName").value.trim();
    var email=document.getElementById("regEmail").value.trim().toLowerCase();
    var pass=document.getElementById("regPassword").value;
    var err=document.getElementById("registerErr");err.textContent="";
    if(!name||!email||!pass){err.textContent="أكمل الاسم الكامل والبريد الإلكتروني وكلمة المرور.";return;}
    if(pass.length<6){err.textContent="كلمة المرور قصيرة، اختر ستة أحرف على الأقل.";return;}
    var members=loadMembers();
    if(members[email]){err.textContent="يوجد حساب بهذا البريد الإلكتروني، سجّل الدخول به.";return;}
    members[email]={name:name,hash:await hash(email+"|"+pass),favs:[]};
    saveMembers(members);
    localStorage.setItem(MEMBER_SESSION,email);
    showMember(email);
  });
  var mlo=document.getElementById("memberLogout");
  if(mlo)mlo.onclick=function(){
    localStorage.removeItem(MEMBER_SESSION);
    var mp=document.getElementById("memberPanel");if(mp)mp.hidden=true;
    var auth=document.getElementById("authCard");if(auth)auth.style.display="";
    setTab(false);
  };
  var back=document.getElementById("backToDash");
  if(back)back.onclick=showDashHome;
  var overview=document.getElementById("dashOverview");
  if(overview)overview.onclick=function(){closeDrawer();showDashHome();};
  var toggle=document.getElementById("togglePass");
  if(toggle)toggle.onclick=function(){
    var pw=document.getElementById("password");if(!pw)return;
    var show=pw.type==="password";
    pw.type=show?"text":"password";
    toggle.setAttribute("aria-pressed",show?"true":"false");
    toggle.setAttribute("aria-label",show?"إخفاء كلمة المرور":"إظهار كلمة المرور");
  };
  var search=document.getElementById("postSearch");
  if(search)search.addEventListener("input",renderSecPosts);
  var cancelEdit=document.getElementById("cancelEdit");
  if(cancelEdit)cancelEdit.onclick=function(){resetEdit();};
  var fileInput=document.getElementById("pFile"),drop=document.getElementById("fileDrop");
  function previewFile(file){
    var pv=document.getElementById("filePreview");if(!pv)return;
    if(!file){clearFilePreview();return;}
    pv.hidden=false;
    if(/^image\//.test(file.type)){
      var url=URL.createObjectURL(file);
      pv.innerHTML='<img src="'+url+'" alt="">'+esc(file.name);
    }else pv.textContent=file.name;
  }
  if(fileInput)fileInput.addEventListener("change",function(){
    previewFile(fileInput.files&&fileInput.files[0]);
  });
  if(drop){
    ["dragenter","dragover"].forEach(function(ev){
      drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("drag");});
    });
    ["dragleave","drop"].forEach(function(ev){
      drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("drag");});
    });
    drop.addEventListener("drop",function(e){
      var file=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
      if(!file||!fileInput)return;
      try{
        var dt=new DataTransfer();dt.items.add(file);fileInput.files=dt.files;
      }catch(x){}
      previewFile(file);
    });
  }
  document.querySelectorAll("[data-drawer-open]").forEach(function(b){b.onclick=openDrawer});
  var dc=document.getElementById("drawerClose");if(dc)dc.onclick=closeDrawer;
  var dov=document.getElementById("drawerOverlay");if(dov)dov.onclick=closeDrawer;
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeDrawer()});
  var pf=document.getElementById("postForm");
  if(pf)pf.addEventListener("submit",function(e){
    e.preventDefault();
    if(!currentSection)return;
    var err=document.getElementById("postErr"),ok=document.getElementById("postOk");
    err.textContent="";ok.textContent="";
    var fileInput=document.getElementById("pFile");
    var file=fileInput.files&&fileInput.files[0];
    function publish(fileData,fileName){
      var posts=load(),wasEdit=editingIndex>-1&&posts[editingIndex];
      var data={
        section:currentSection.key,
        title:document.getElementById("pTitle").value.trim(),
        body:document.getElementById("pBody").value.trim(),
        video:document.getElementById("pVideo").value.trim(),
        link:document.getElementById("pLink").value.trim(),
        fileData:fileData||(wasEdit?posts[editingIndex].fileData||"":""),
        fileName:fileName||(wasEdit?posts[editingIndex].fileName||"":""),
        date:wasEdit?posts[editingIndex].date:new Date().toLocaleDateString("ar-EG")
      };
      if(wasEdit)posts[editingIndex]=data;else posts.unshift(data);
      try{save(posts)}catch(x){
        err.textContent="مساحة الحفظ على هذا الجهاز ممتلئة. احذف منشورات قديمة أو ملفات كبيرة ثم حاول مرة أخرى.";return;
      }
      resetEdit();
      ok.textContent=wasEdit?"تم حفظ تعديل المنشور في قسم «"+currentSection.name+"».":"تم النشر في قسم «"+currentSection.name+"» على هذا الجهاز، وسيظهر في صفحته بالموقع.";
      renderSecPosts();render();
    }
    if(file){
      if(file.size>MAX_FILE){
        err.textContent="الملف كبير جدًا ("+(file.size/1048576).toFixed(1)+" ميغابايت). الحد الأقصى ٢ ميغابايت لأنه يُحفظ على هذا الجهاز؛ صغّر الصورة أو ارفع الفيديو على يوتيوب والصق رابطه بدلًا من ذلك.";
        return;
      }
      var reader=new FileReader();
      reader.onload=function(){publish(reader.result,file.name)};
      reader.onerror=function(){err.textContent="تعذّرت قراءة الملف، حاول مرة أخرى."};
      reader.readAsDataURL(file);
    }else publish("","");
  });
  var lo=document.getElementById("logout");
  if(lo)lo.onclick=function(){sessionStorage.removeItem(SESSION);showPanel(false);};
});
})();

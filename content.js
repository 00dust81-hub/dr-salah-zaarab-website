(function(){
"use strict";
var POSTS="salah_site_posts_v1",OWNER="salah_site_owner_v1",SESSION="salah_site_session_v1";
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
var currentSection=null;
function showPanel(on){
  var panel=document.getElementById("panel"),form=document.getElementById("loginForm");
  if(panel)panel.classList.toggle("open",!!on);
  if(form)form.style.display=on?"none":"";
  var wrap=document.getElementById("loginWrap");
  if(wrap)wrap.classList.toggle("wide",!!on);
  var head=document.querySelector(".pagehead");
  if(head)head.style.display=on?"none":"";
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
  var stats=document.getElementById("dashStats");
  if(stats)stats.innerHTML='<div class="stat"><b>'+total+'</b><span>منشور على هذا الجهاز</span></div>'+
    '<div class="stat"><b>'+SECTIONS.length+'</b><span>قسمًا في الموقع</span></div>'+
    '<div class="stat"><b>'+SECTIONS.filter(function(s){return c[s.key]}).length+'</b><span>قسمًا فيه محتوى</span></div>';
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
  document.getElementById("secHint").textContent=s.hint+" — يظهر في صفحة «"+s.name+"» بالموقع على هذا الجهاز";
  document.getElementById("postOk").textContent="";
  document.getElementById("postErr").textContent="";
  renderSecPosts();
  window.scrollTo({top:0});
}
function renderSecPosts(){
  var box=document.getElementById("secPosts");if(!box||!currentSection)return;
  var posts=load(),mine=[];
  posts.forEach(function(p,i){if(p.section===currentSection.key)mine.push({p:p,i:i})});
  box.innerHTML=mine.length?mine.map(function(x){
    return '<div class="post">'+postHtml(x.p).replace(/^<article class="post">|<\/article>$/g,"")+
      '<button class="del" data-del="'+x.i+'" type="button">حذف هذا المنشور</button></div>';
  }).join(""):'<div class="empty"><div class="eicon">✦</div><p>لا منشورات في هذا القسم بعد</p></div>';
  box.querySelectorAll("[data-del]").forEach(function(b){
    b.onclick=function(){
      if(!confirm("حذف هذا المنشور؟"))return;
      var p=load();p.splice(+b.getAttribute("data-del"),1);save(p);
      renderSecPosts();render();
    };
  });
}
document.addEventListener("DOMContentLoaded",function(){
  render();
  var form=document.getElementById("loginForm");
  if(sessionStorage.getItem(SESSION)==="1"&&document.getElementById("panel"))showPanel(true);
  if(form)form.addEventListener("submit",async function(e){
    e.preventDefault();
    var email=document.getElementById("email").value.trim().toLowerCase();
    var pass=document.getElementById("password").value;
    var err=document.getElementById("loginErr");err.textContent="";
    var digest=await hash(email+"|"+pass);
    var owner=null;try{owner=JSON.parse(localStorage.getItem(OWNER))}catch(x){}
    if(!owner){
      localStorage.setItem(OWNER,JSON.stringify({email:email,hash:digest}));
    }else if(owner.email!==email||owner.hash!==digest){
      err.textContent="البريد الإلكتروني أو كلمة المرور غير صحيحة.";return;
    }
    sessionStorage.setItem(SESSION,"1");showPanel(true);
  });
  var back=document.getElementById("backToDash");
  if(back)back.onclick=showDashHome;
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
      var posts=load();
      posts.unshift({
        section:currentSection.key,
        title:document.getElementById("pTitle").value.trim(),
        body:document.getElementById("pBody").value.trim(),
        video:document.getElementById("pVideo").value.trim(),
        link:document.getElementById("pLink").value.trim(),
        fileData:fileData||"",fileName:fileName||"",
        date:new Date().toLocaleDateString("ar-EG")
      });
      try{save(posts)}catch(x){
        err.textContent="مساحة الحفظ على هذا الجهاز ممتلئة. احذف منشورات قديمة أو ملفات كبيرة ثم حاول مرة أخرى.";return;
      }
      pf.reset();
      ok.textContent="تم النشر في قسم «"+currentSection.name+"» على هذا الجهاز، وسيظهر في صفحته بالموقع.";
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

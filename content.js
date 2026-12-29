(function(){
"use strict";
var POSTS="salah_site_posts_v1",MEMBERS="salah_site_members_v1";
var MAX_FILE=20*1024*1024;
var sb=window.SALAH_SUPABASE||null;
var remotePosts=[],remoteLoaded=false,currentUser=null,currentProfile=null;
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
function activePosts(){return remoteLoaded?remotePosts:load()}
function normalizePost(p){
 return {id:p.id,section:p.section,title:p.title||"",body:p.body||"",video:p.video_url||p.video||"",
  link:p.link_url||p.link||"",fileUrl:p.file_url||"",fileData:p.fileData||"",fileName:p.file_name||p.fileName||"",
  fileType:p.file_type||"",authorId:p.author_id||null,
  date:p.created_at?new Date(p.created_at).toLocaleDateString("ar-EG"):(p.date||"")};
}
async function fetchPosts(){
 if(!sb)return false;
 try{
  var res=await sb.from("posts").select("*").order("created_at",{ascending:false});
  if(res.error)throw res.error;
  remotePosts=(res.data||[]).map(normalizePost);remoteLoaded=true;render();
  if(document.getElementById("panel")&&document.getElementById("panel").classList.contains("open")){
    if(currentSection)renderSecPosts();else showDashHome();
  }
  return true;
 }catch(e){remoteLoaded=false;render();return false;}
}
function esc(s){return String(s||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var DEFAULT_ARTICLES=[
 {id:"default-hujurat",title:"وقفات تربوية مع سورة الحجرات",cat:"تربية قرآنية",date:"29 ديسمبر 2026",image:"",body:"تأخذنا سورة الحجرات في رحلة تربوية رفيعة لبناء المجتمع المؤمن على أسس الأدب مع الله ورسوله، وحسن الظن، وإصلاح ذات البين، حتى تستقيم العلاقات وتسمو الأخلاق.\n\nتعلّمنا السورة أن الكلمة مسؤولية، وأن التثبت قبل نقل الأخبار حماية للمجتمع من الفتنة، وأن الإصلاح بين الناس عبادة عظيمة تفتح أبواب المودة وتغلق أبواب الشقاق.\n\nوفي ختام هذه الوقفات يبقى الدرس الأكبر أن تقوى الله هي ميزان التفاضل الحقيقي، وأن حسن الخلق ثمرة الإيمان الصادق في الحياة اليومية."},
 {id:"default-thabat",title:"معاني الثبات والأمل في آيات القرآن الكريم",cat:"خواطر إيمانية",date:"29 ديسمبر 2026",image:"",body:"في آيات القرآن الكريم نور يهدي القلوب في أوقات الشدة، ومعانٍ عظيمة للثبات على الحق وحسن الظن بالله، تفتح للإنسان باب الأمل والطمأنينة مهما اشتدت الابتلاءات.\n\nيذكّرنا القرآن أن مع العسر يسرًا، وأن الصبر مفتاح الفرج، وأن القلوب إذا تعلقت بالله لم تنكسر أمام تقلبات الدنيا.\n\nفالثبات ليس جمودًا، بل يقين راسخ وعمل صالح ورضا بقضاء الله، والأمل وقود المؤمن في طريقه إلى ربه."}
];
function articleImage(p){
  var src=p.fileUrl||p.fileData||"",type=p.fileType||"";
  if(!src)return "";
  if(/^image\//.test(type)||/^data:image\//.test(src)||/\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(src))return src;
  return "";
}
function articleHref(a){return "articles.html?article="+encodeURIComponent(a.id)}
function articleCard(a){
  var eye=ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>');
  var href=articleHref(a);
  var media=a.image?'<span class="article-card-media"><img src="'+esc(a.image)+'" alt="'+esc(a.title)+'" loading="lazy"></span>'
    :'<span class="article-card-media article-card-decor" aria-hidden="true"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="#174d4c"/><path d="M40 180V84a120 120 0 0 1 240 0v96" fill="none" stroke="#c8944d" stroke-opacity=".55" stroke-width="2"/><g fill="none" stroke="#e8cf9a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M104 34h88l34 34v78H104zM192 34v34h34"/><path d="M128 92h64M128 114h44"/></g></svg></span>';
  return '<article class="article-card" data-article-href="'+esc(href)+'">'+media+'<span class="article-cat">'+esc(a.cat||"مقالات")+'</span>'+
   '<h3><a href="'+esc(href)+'">'+esc(a.title)+'</a></h3><p>'+esc(a.body||"")+'</p>'+
   (a.date?'<span class="article-date">'+esc(a.date)+'</span>':"")+
   '<a class="article-read" href="'+esc(href)+'">اقرأ المقال ←<span class="article-eye" aria-hidden="true">'+eye+'</span></a></article>';
}
function combinedArticles(){
  var local=activePosts().filter(function(p){return p.section==="articles"||p.section==="people"})
    .map(function(p){return{id:String(p.id||p.title),title:p.title,cat:p.section==="people"?"مقالات الناس":"المقالات",body:p.body||"",date:p.date||"",image:articleImage(p),video:p.video||"",link:p.link||""}});
  var seen={};local.forEach(function(a){seen[a.title]=1;seen[a.id]=1});
  return local.concat(DEFAULT_ARTICLES.filter(function(a){return !seen[a.title]&&!seen[a.id]}));
}
function backButton(){
  return '<button type="button" class="article-back" data-article-back><span aria-hidden="true">→</span> العودة للخلف</button>';
}
function renderArticleReader(){
  var box=document.getElementById("articleReader");if(!box)return;
  var id=new URLSearchParams(location.search).get("article");
  var grid=document.querySelector("[data-articles-grid]");
  var head=document.querySelector(".pagehead");
  if(!id){box.hidden=true;box.innerHTML="";if(grid)grid.hidden=false;if(head)head.hidden=false;return;}
  var a=combinedArticles().filter(function(x){return String(x.id)===id})[0];
  box.hidden=false;if(grid)grid.hidden=true;if(head)head.hidden=true;
  if(!a){
    box.innerHTML=backButton()+'<div class="article-notfound"><h1>'+(sb&&!remoteLoaded?"جارٍ تحميل المقال…":"المقال غير موجود")+'</h1>'+
      (sb&&!remoteLoaded?"":'<p>ربما حُذف هذا المقال أو تغيّر رابطه.</p>')+'</div>'+backButton();
  }else{
    document.title=a.title+" | الموقع الرسمي للدكتور صلاح زعرب";
    var img=a.image?'<figure class="article-reader-media"><button type="button" class="article-reader-imgbtn" data-lightbox="'+esc(a.image)+'" aria-label="عرض الصورة بحجمها الكامل"><img src="'+esc(a.image)+'" alt="'+esc(a.title)+'"></button></figure>':"";
    var extra="";
    if(a.video||a.link)extra=mediaHtml({title:a.title,video:a.video,link:a.link,fileUrl:"",fileData:"",fileType:"",fileName:""})+
      (a.link?'<p class="article-extra-link"><a class="btn" href="'+esc(a.link)+'" target="_blank" rel="noopener">فتح الرابط المرافق</a></p>':"");
    box.innerHTML=backButton()+'<article class="article-full"><span class="article-cat">'+esc(a.cat||"مقالات")+'</span>'+
      '<h1>'+esc(a.title)+'</h1><div class="article-full-meta"><span class="article-meta-author">بقلم د. صلاح محروس سعيد زعرب</span>'+(a.date?'<span class="article-meta-sep" aria-hidden="true">•</span><span class="article-meta-date">'+esc(a.date)+'</span>':"")+'</div>'+img+
      '<div class="article-full-body">'+esc(a.body||"").replace(/\n/g,"<br>")+'</div>'+extra+'</article>'+backButton();
  }
  box.querySelectorAll("[data-article-back]").forEach(function(b){
    b.onclick=function(){if(history.length>1)history.back();else location.href="articles.html";};
  });
  box.querySelectorAll("[data-lightbox]").forEach(function(b){
    b.onclick=function(){openLightbox(b.getAttribute("data-lightbox"));};
  });
  window.scrollTo({top:0});
}
function openLightbox(src){
  closeLightbox();
  var lb=document.createElement("div");lb.className="article-lightbox";lb.id="articleLightbox";
  lb.innerHTML='<button type="button" class="article-lightbox-close" aria-label="إغلاق المعاينة">'+
    ico('<path d="m6 6 12 12M18 6 6 18"/>')+'</button><img src="'+esc(src)+'" alt="">';
  document.body.appendChild(lb);document.body.classList.add("lightbox-open");
  lb.addEventListener("click",function(e){if(e.target===lb||e.target.closest(".article-lightbox-close"))closeLightbox();});
}
function closeLightbox(){
  var lb=document.getElementById("articleLightbox");if(lb)lb.remove();
  document.body.classList.remove("lightbox-open");
}
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeLightbox();});
function renderArticles(){
  var all=combinedArticles();
  var home=document.querySelector("[data-home-articles]");
  if(home){
    var shown=all.slice(0,4);
    home.className=home.className.replace(/\bcount-\d\b/g,"").trim()+" count-"+shown.length;
    home.innerHTML=shown.map(articleCard).join("");
  }
  var grid=document.querySelector("[data-articles-grid]");
  if(grid)grid.innerHTML=all.map(articleCard).join("");
  document.querySelectorAll("[data-article-href]").forEach(function(card){
    card.onclick=function(e){if(!e.target.closest("a"))location.href=card.getAttribute("data-article-href");};
  });
  renderArticleReader();
}
function initBackTop(){
  document.querySelectorAll("footer .back-top").forEach(function(bt){
    addEventListener("scroll",function(){bt.classList.toggle("show",scrollY>600)},{passive:true});
    bt.addEventListener("click",function(){scrollTo({top:0,behavior:"smooth"})});
  });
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
  var fileSrc=p.fileUrl||p.fileData||"",fileType=p.fileType||"";
  if(fileSrc){
    if(/^image\//.test(fileType)||/^data:image\//.test(fileSrc))h+='<img class="post-img" src="'+esc(fileSrc)+'" alt="'+esc(p.title)+'" loading="lazy">';
    else if(/^audio\//.test(fileType)||/^data:audio\//.test(fileSrc))h+='<audio controls src="'+esc(fileSrc)+'" style="width:100%"></audio>';
    else if(/^video\//.test(fileType)||/^data:video\//.test(fileSrc))h+='<video controls src="'+esc(fileSrc)+'" style="width:100%;border-radius:12px"></video>';
    else h+='<p><a class="btn" href="'+esc(fileSrc)+'" target="_blank" rel="noopener" download>تنزيل الملف: '+esc(p.fileName||"")+'</a></p>';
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
  var posts=activePosts();
  document.querySelectorAll(".local-posts").forEach(function(box){
    var sec=box.getAttribute("data-section");
    var mine=posts.filter(function(p){return p.section===sec});
    box.innerHTML=mine.map(postHtml).join("");
    var empty=document.querySelector('[data-empty-for="'+sec+'"]');
    if(empty)empty.style.display=mine.length?"none":"";
  });
}
/* ---------- Dashboard ---------- */
var currentSection=null,editingId=null;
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
  var c={};activePosts().forEach(function(p){c[p.section]=(c[p.section]||0)+1});return c;
}
function showDashHome(){
  currentSection=null;
  var home=document.getElementById("dashHome"),sec=document.getElementById("dashSection");
  if(home)home.hidden=false; if(sec)sec.hidden=true;
  var c=counts(),total=activePosts().length;
  var title=document.getElementById("dashTitle");if(title)title.textContent="نظرة عامة";
  var stats=document.getElementById("dashStats");
  if(stats)stats.innerHTML=
    '<div class="stat"><span class="sicon">'+ico('<path d="M6 2h9l5 5v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/>')+'</span><b>'+total+'</b><span>منشور في قاعدة البيانات</span></div>'+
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
  document.getElementById("secHint").textContent=s.hint+"، ويظهر المنشور في صفحة «"+s.name+"» لجميع زوار الموقع";
  var title=document.getElementById("dashTitle");if(title)title.textContent=s.name;
  var postsTitle=document.getElementById("secPostsTitle");if(postsTitle)postsTitle.textContent="المنشورات الحالية في قسم "+s.name;
  var search=document.getElementById("postSearch");if(search)search.value="";
  resetEdit();buildDrawer();
  document.getElementById("postOk").textContent="";
  document.getElementById("postErr").textContent="";
  renderSecPosts();
  window.scrollTo({top:0});
}
function resetEdit(){
  editingId=null;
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
  var mine=remotePosts.filter(function(p){
    return p.section===currentSection.key&&(!q||String(p.title||"").indexOf(q)>-1);
  });
  box.innerHTML=mine.length?mine.map(function(p){
    var badges='<div class="post-badges"><span>'+esc(p.date)+'</span>'+
      (p.video?'<span>فيديو</span>':"")+(p.link?'<span>رابط</span>':"")+
      ((p.fileUrl||p.fileData)?'<span>'+esc(p.fileName||"ملف مرفق")+'</span>':"")+'</div>';
    return '<div class="post"><h3>'+esc(p.title)+'</h3>'+badges+
      (p.body?'<p>'+esc(p.body).replace(/\n/g,"<br>")+'</p>':"")+mediaHtml(p)+
      (p.link?'<p><a class="btn" href="'+esc(p.link)+'" target="_blank" rel="noopener">فتح الرابط</a></p>':"")+
      '<div class="post-actions"><button class="edit-btn" data-edit="'+esc(p.id)+'" type="button">تعديل</button>'+
      '<button class="del-btn" data-del="'+esc(p.id)+'" type="button">حذف</button></div></div>';
  }).join(""):'<div class="empty"><div class="eicon">'+ico('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>')+'</div><p>'+(q?"لا توجد منشورات مطابقة لبحثك في هذا القسم":"لا توجد منشورات في هذا القسم بعد")+'</p></div>';
  box.querySelectorAll("[data-del]").forEach(function(b){
    b.onclick=async function(){
      if(!confirm("هل تريد حذف هذا المنشور؟"))return;
      var id=b.getAttribute("data-del");
      var err=document.getElementById("postErr");if(err)err.textContent="";
      try{
        var res=await sb.from("posts").delete().eq("id",id);
        if(res.error)throw res.error;
        if(editingId===id)resetEdit();
        await fetchPosts();renderSecPosts();
      }catch(e){if(err)err.textContent=arabicError(e,"تعذّر حذف المنشور، حاول مرة أخرى.");}
    };
  });
  box.querySelectorAll("[data-edit]").forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute("data-edit");
      var post=remotePosts.filter(function(x){return String(x.id)===String(id)})[0];if(!post)return;
      editingId=post.id;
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
function arabicError(e,fallback){
  var m=String((e&&e.message)||e||"").toLowerCase();
  if(m.indexOf("invalid login credentials")>-1)return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  if(m.indexOf("already registered")>-1||m.indexOf("already exists")>-1)return "يوجد حساب بهذا البريد الإلكتروني، سجّل الدخول به.";
  if(m.indexOf("password")>-1&&(m.indexOf("least")>-1||m.indexOf("weak")>-1||m.indexOf("short")>-1))return "كلمة المرور قصيرة، اختر ستة أحرف على الأقل.";
  if(m.indexOf("invalid email")>-1)return "أدخل بريدًا إلكترونيًا صحيحًا.";
  if(m.indexOf("email not confirmed")>-1)return "لم يُؤكَّد بريدك الإلكتروني بعد، تحقق من رسالة التأكيد ثم سجّل الدخول.";
  if(m.indexOf("rate limit")>-1||m.indexOf("too many")>-1)return "محاولات كثيرة في وقت قصير، انتظر قليلًا ثم حاول مرة أخرى.";
  if(m.indexOf("failed to fetch")>-1||m.indexOf("network")>-1)return "تعذّر الاتصال بالخادم، تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.";
  if(m.indexOf("row-level security")>-1||m.indexOf("permission")>-1||m.indexOf("not authorized")>-1)return "ليست لديك صلاحية تنفيذ هذا الإجراء.";
  if(m.indexOf("payload too large")>-1||m.indexOf("exceeded")>-1)return "الملف كبير جدًا، اختر ملفًا أصغر ثم حاول مرة أخرى.";
  return fallback||"حدث خطأ غير متوقع، حاول مرة أخرى.";
}
var FAV_ITEMS=[
 {key:"books",name:"الكتب والمؤلفات",href:"books.html"},
 {key:"articles",name:"المقالات والكتابات العلمية",href:"articles.html"},
 {key:"lectures",name:"المحاضرات",href:"lectures.html"},
 {key:"sermons",name:"الخطب",href:"sermons.html"}
];
function favKey(){return "salah_site_favs_"+(currentUser?currentUser.id:"guest")}
function loadFavs(){
  try{
    var raw=localStorage.getItem(favKey());
    if(raw)return JSON.parse(raw)||[];
    if(currentUser&&currentUser.email){
      var old=JSON.parse(localStorage.getItem(MEMBERS)||"{}");
      if(old[currentUser.email]&&old[currentUser.email].favs){
        localStorage.setItem(favKey(),JSON.stringify(old[currentUser.email].favs));
        return old[currentUser.email].favs;
      }
    }
  }catch(e){}
  return [];
}
function showMember(user,profile){
  var auth=document.getElementById("authCard"),mp=document.getElementById("memberPanel"),panel=document.getElementById("panel");
  if(auth)auth.style.display="none";
  if(panel)panel.classList.remove("open");
  if(mp)mp.hidden=false;
  document.body.classList.remove("panel-open");
  var wrap=document.getElementById("loginWrap");if(wrap)wrap.classList.remove("wide");
  var name=(profile&&profile.full_name)||(user.user_metadata&&user.user_metadata.full_name)||"قارئنا الكريم";
  var w=document.getElementById("memberWelcome");if(w)w.textContent="مرحباً بك، "+name;
  var n=document.getElementById("memberName");if(n)n.textContent=name;
  var e=document.getElementById("memberEmail");if(e)e.textContent=user.email||"";
  renderFavs();
  window.scrollTo({top:0});
}
function renderFavs(){
  var box=document.getElementById("memberFavs");if(!box)return;
  var favs=loadFavs();
  box.innerHTML=FAV_ITEMS.map(function(it){
    var on=favs.indexOf(it.key)>-1;
    return '<div class="member-fav"><a href="'+it.href+'">'+it.name+'</a>'+
     '<button type="button" class="fav-btn'+(on?" on":"")+'" data-fav="'+it.key+'" aria-pressed="'+on+'">'+(on?"محفوظة في المفضلة":"حفظ في المفضلة")+'</button></div>';
  }).join("");
  box.querySelectorAll("[data-fav]").forEach(function(b){
    b.onclick=function(){
      var f=loadFavs(),k=b.getAttribute("data-fav"),i=f.indexOf(k);
      if(i>-1)f.splice(i,1);else f.push(k);
      try{localStorage.setItem(favKey(),JSON.stringify(f))}catch(e){}
      renderFavs();
    };
  });
}
function showAuth(){
  var auth=document.getElementById("authCard"),mp=document.getElementById("memberPanel");
  if(auth)auth.style.display="";
  if(mp)mp.hidden=true;
  showPanel(false);
}
async function fetchProfile(user){
  if(!sb||!user)return null;
  for(var attempt=0;attempt<2;attempt++){
    var res=await sb.from("profiles").select("*").eq("id",user.id).maybeSingle();
    if(!res.error&&res.data)return res.data;
    if(attempt===0)await new Promise(function(r){setTimeout(r,700)});
  }
  return {id:user.id,email:user.email,full_name:(user.user_metadata&&user.user_metadata.full_name)||"",role:"reader"};
}
async function handleSession(session){
  if(!document.getElementById("authCard"))return;
  if(!session||!session.user){currentUser=null;currentProfile=null;showAuth();return;}
  currentUser=session.user;
  currentProfile=await fetchProfile(currentUser);
  if(currentProfile&&currentProfile.role==="admin")showPanel(true);
  else showMember(currentUser,currentProfile);
}
async function initAuth(){
  if(!sb||!document.getElementById("authCard"))return;
  try{
    var res=await sb.auth.getSession();
    await handleSession(res.data?res.data.session:null);
  }catch(e){showAuth();}
  sb.auth.onAuthStateChange(function(event,session){
    if(event==="SIGNED_OUT"){currentUser=null;currentProfile=null;showAuth();return;}
    if(session&&(!currentUser||currentUser.id!==session.user.id))handleSession(session);
  });
}
document.addEventListener("DOMContentLoaded",function(){
  render();
  initSiteDrawer();initBackTop();
  fetchPosts();
  initAuth();
  var form=document.getElementById("loginForm");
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
  function setBusy(formEl,busy){
    if(!formEl)return;
    formEl.querySelectorAll("button,input").forEach(function(el){el.disabled=!!busy;});
  }
  if(form)form.addEventListener("submit",async function(e){
    e.preventDefault();
    var email=document.getElementById("email").value.trim().toLowerCase();
    var pass=document.getElementById("password").value;
    var err=document.getElementById("loginErr");err.textContent="";
    if(!email||!pass){err.textContent="أدخل البريد الإلكتروني وكلمة المرور.";return;}
    if(!sb){err.textContent="تعذّر الاتصال بالخادم، تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.";return;}
    setBusy(form,true);
    try{
      var res=await sb.auth.signInWithPassword({email:email,password:pass});
      if(res.error)throw res.error;
      await handleSession(res.data.session);
    }catch(ex){err.textContent=arabicError(ex,"تعذّر تسجيل الدخول، حاول مرة أخرى.");}
    finally{setBusy(form,false);}
  });
  if(regForm)regForm.addEventListener("submit",async function(e){
    e.preventDefault();
    var name=document.getElementById("regName").value.trim();
    var email=document.getElementById("regEmail").value.trim().toLowerCase();
    var pass=document.getElementById("regPassword").value;
    var err=document.getElementById("registerErr");err.textContent="";
    if(!name||!email||!pass){err.textContent="أكمل الاسم الكامل والبريد الإلكتروني وكلمة المرور.";return;}
    if(pass.length<6){err.textContent="كلمة المرور قصيرة، اختر ستة أحرف على الأقل.";return;}
    if(!sb){err.textContent="تعذّر الاتصال بالخادم، تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.";return;}
    setBusy(regForm,true);
    try{
      var res=await sb.auth.signUp({email:email,password:pass,options:{data:{full_name:name}}});
      if(res.error)throw res.error;
      if(res.data&&res.data.session){await handleSession(res.data.session);}
      else{
        err.textContent="تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده ثم سجّل الدخول.";
        setTab(false);
      }
    }catch(ex){err.textContent=arabicError(ex,"تعذّر إنشاء الحساب، حاول مرة أخرى.");}
    finally{setBusy(regForm,false);}
  });
  var mlo=document.getElementById("memberLogout");
  if(mlo)mlo.onclick=async function(){
    try{if(sb)await sb.auth.signOut();}catch(e){}
    currentUser=null;currentProfile=null;showAuth();setTab(false);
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
  if(pf)pf.addEventListener("submit",async function(e){
    e.preventDefault();
    if(!currentSection)return;
    var err=document.getElementById("postErr"),ok=document.getElementById("postOk");
    err.textContent="";ok.textContent="";
    if(!sb||!currentUser||!currentProfile||currentProfile.role!=="admin"){
      err.textContent="انتهت الجلسة أو ليست لديك صلاحية النشر، سجّل الدخول مرة أخرى.";return;
    }
    var title=document.getElementById("pTitle").value.trim();
    if(!title){err.textContent="أدخل عنوان المنشور.";return;}
    var fileEl=document.getElementById("pFile");
    var file=fileEl.files&&fileEl.files[0];
    if(file&&file.size>MAX_FILE){
      err.textContent="الملف كبير جدًا ("+(file.size/1048576).toFixed(1)+" ميغابايت). الحد الأقصى 20 ميغابايت؛ صغّر الملف أو ارفع الفيديو على يوتيوب والصق رابطه بدلًا من ذلك.";
      return;
    }
    var wasEdit=!!editingId;
    var existing=wasEdit?remotePosts.filter(function(x){return String(x.id)===String(editingId)})[0]:null;
    var data={
      section:currentSection.key,
      title:title,
      body:document.getElementById("pBody").value.trim(),
      video_url:document.getElementById("pVideo").value.trim()||null,
      link_url:document.getElementById("pLink").value.trim()||null,
      file_url:existing?existing.fileUrl||null:null,
      file_name:existing?existing.fileName||null:null,
      file_type:existing?existing.fileType||null:null,
      author_id:currentUser.id,
      updated_at:new Date().toISOString()
    };
    var btn=document.getElementById("publishBtn");
    if(btn)btn.disabled=true;
    try{
      if(file){
        var ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"")||"bin";
        var path=currentSection.key+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,10)+"."+ext;
        var up=await sb.storage.from("media").upload(path,file,{contentType:file.type||undefined,upsert:false});
        if(up.error)throw up.error;
        var pub=sb.storage.from("media").getPublicUrl(path);
        data.file_url=pub.data.publicUrl;
        data.file_name=file.name;
        data.file_type=file.type||null;
      }
      var res;
      if(wasEdit)res=await sb.from("posts").update(data).eq("id",editingId);
      else res=await sb.from("posts").insert(data);
      if(res.error)throw res.error;
      resetEdit();
      ok.textContent=wasEdit?"تم حفظ تعديل المنشور في قسم «"+currentSection.name+"» وسيظهر لجميع الزوار.":"تم النشر في قسم «"+currentSection.name+"» وسيظهر لجميع زوار الموقع.";
      await fetchPosts();renderSecPosts();
    }catch(ex){
      err.textContent=arabicError(ex,"تعذّر حفظ المنشور في قاعدة البيانات، حاول مرة أخرى.");
    }finally{if(btn)btn.disabled=false;}
  });
  var lo=document.getElementById("logout");
  if(lo)lo.onclick=async function(){
    try{if(sb)await sb.auth.signOut();}catch(e){}
    currentUser=null;currentProfile=null;showAuth();
  };
});
})();

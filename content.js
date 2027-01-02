(function(){
"use strict";
var POSTS="salah_site_posts_v1",MEMBERS="salah_site_members_v1";
var MAX_FILE=20*1024*1024;
var sb=window.SALAH_SUPABASE||null;
var remotePosts=[],remoteLoaded=false,currentUser=null,currentProfile=null;
var commentCountMap={},seedingDefaults=false,seedCheckDone=false;
function ico(p){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'}
var SECTIONS=[
 {key:"lectures",name:"المحاضرات",hint:"انشر محاضرة بنص أو فيديو",icon:ico('<path d="M12 3v3M5 21h14M6 21v-8a6 6 0 0 1 12 0v8"/><circle cx="12" cy="10" r="2"/>')},
 {key:"sermons",name:"الخطب",hint:"انشر خطبة جمعة أو موعظة",icon:ico('<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>')},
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
var BAD_POST_ID="58089485-7cfc-4f24-8f42-714be134e91c";
function isBadPost(p){return p&&(p.id===BAD_POST_ID||(p.title==="كتاب تقوى"&&String(p.body||"").indexOf("احمد بمقنقتف")>-1))}
function activePosts(){return (remoteLoaded?remotePosts:load()).filter(function(p){return !isBadPost(p)&&p.section!=="assistant-settings"})}
async function cleanupBadPost(){try{if(!sb||!remotePosts.some(isBadPost))return;var s=await sb.auth.getSession();var u=s.data&&s.data.session?s.data.session.user:null;if(!u)return;var prof=await fetchProfile(u);if(!prof||prof.role!=="admin")return;await SiteStore.deletePost(BAD_POST_ID);remotePosts=remotePosts.filter(function(x){return !isBadPost(x)});render();}catch(e){}}
function normalizePost(p){
 return {id:p.id,section:p.section,title:p.title||"",body:p.body||"",video:p.video_url||p.video||"",
  link:p.link_url||p.link||"",fileUrl:p.file_url||"",fileData:p.fileData||"",fileName:p.file_name||p.fileName||"",
  fileType:p.file_type||"",authorId:p.author_id||null,
  thumbnail:p.thumbnail_url||p.thumbnail||"",category:p.category||"",
  views:+p.views||0,likes:+p.likes||0,shares:+p.shares||0,downloads:+p.downloads||0,createdAt:p.created_at||"",
  date:p.created_at?arabicDate(p.created_at):(p.date||"")};
}
async function fetchPosts(){
 if(!sb)return false;
 try{
  var results=await Promise.all([SiteStore.listPosts(),SiteStore.commentCounts().catch(function(){return{}})]);
  remotePosts=results[0];commentCountMap=results[1]||{};remoteLoaded=true;cleanupBadPost();render();renderWatch();renderPostReader();renderNewsTicker();
  maybeSeedDefaults();
  if(document.getElementById("panel")&&document.getElementById("panel").classList.contains("open")){
    if(currentSection)renderSecPosts();else showDashHome();
  }
  return true;
 }catch(e){remoteLoaded=false;render();return false;}
}
function esc(s){return String(s||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}

function arabicDate(v){try{return new Date(v).toLocaleDateString("ar-EG-u-nu-latn",{day:"numeric",month:"long",year:"numeric"})}catch(e){return String(v||"")}}
function fmtNum(n){try{return (+n||0).toLocaleString("ar-EG-u-nu-latn")}catch(e){return String(+n||0)}}
function ytThumb(url){var id=ytId(url);return id?"https://img.youtube.com/vi/"+id+"/maxresdefault.jpg":""}
function thumbFallback(el){if(el&&el.src.indexOf("maxresdefault")>-1)el.src=el.src.replace("maxresdefault","hqdefault")}
function postThumb(p){return p.thumbnail||ytThumb(p.video)||articleImage(p)||""}
var SECTION_PAGES={lectures:"lectures.html",sermons:"sermons.html",lessons:"lessons.html",articles:"articles.html",people:"articles.html",books:"books.html",fatwas:"fatwas.html",audio:"audio.html",video:"video.html",news:"news.html",photos:"photos.html",faq:"faq.html",bio:"bio.html",contact:"contact.html"};
var SECTION_PHOTOS={bio:"https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=800&q=70",lectures:"https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=800&q=70",sermons:"https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=800&q=70",lessons:"https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=800&q=70",articles:"https://images.unsplash.com/photo-1585036156171-384164a8c675?auto=format&fit=crop&w=800&q=70",books:"https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=800&q=70",fatwas:"https://images.unsplash.com/photo-1466442929976-97f336a657be?auto=format&fit=crop&w=800&q=70",audio:"https://images.unsplash.com/photo-1478737270239-2f02b77fc618?auto=format&fit=crop&w=800&q=70",video:"https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=800&q=70",news:"https://images.unsplash.com/photo-1512632578888-169bbbc64f33?auto=format&fit=crop&w=800&q=70",photos:"https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=70",faq:"https://images.unsplash.com/photo-1542816417-0983c9c9ad53?auto=format&fit=crop&w=800&q=70"};
function sectionPhoto(k){return SECTION_PHOTOS[k]||SECTION_PHOTOS.news}
function postHref(p){
 if(p.section==="articles"||p.section==="people")return articleHref(p);
 if(videoSource(p))return "watch.html?id="+encodeURIComponent(p.id);
 return "post.html?id="+encodeURIComponent(p.id);
}

var SZ_BOOK_CATALOG=[
["الكافية في إتقان سورة الفاتحة","7476bb18-3c85-492b-b9fa-d7c1d88ea86e"],["الوصايا التسع في سورة الحجرات","e04ee7b5-d87b-466b-8206-35a6fe15fa0e"],
["يوميات نازح","349fdf33-c542-48a4-8235-8056c3ee58e8"],["رسائل من آيات القرآن","3f0cb795-3fc8-4f88-af2b-ff4c78137594"],
["فإنك بأعيننا","8fd2a27f-84c9-4fce-8636-ce93420dcf3e"],["رسائل إلى المشتاقين","49fbe65a-a18c-40b4-bb07-2de6553642bd"],
["برنامج تصحيح مفاهيم","88a3e752-a626-44f1-82c0-f68df830e5cc"],["نفي الولاء وفضح البلاء","fc0583ca-c8b0-49ca-941d-bc594d5bb96b"],
["القاعدة القرآنية","2c1debd6-a3cd-43c9-9df6-59ce719f1106"],["تحفة الفرقان","6acd6d40-1431-4c70-a96a-ca8009802c1d"],
["أسرار التواصل وقوة الاتصال","fe475425-1ec0-411e-96d4-922f293ccc4e"],["الاحتجاج السلمي ومشروعيته في الفقه الإسلامي","book-12"],
["سورة يوسف عليه السلام من الكيد إلى المجد","ee661387-d48a-4c80-9f58-eda625b1a1f8"],["الكون كله يسبح بحمد الله","cd44e01f-3244-4924-9b3e-36296663d857"],
["ابدأ من الصفر واهتم ببناء نفسك","81e057f1-b8fd-49fd-98f2-297820501cd9"],["وجدت نفسي","71c2a08c-ae47-4ab0-aca8-93d8b66b4aee"],
["ماذا لو كانت هذه آخر صلاة لك","f53f03c5-6536-40e6-956f-cf8b4a1307a3"],["ملاحم غزة ونهاية إسرائيل","c409dac4-0aae-4b41-9b68-4e8c150ede51"],
["مقبرة القرارات الصغيرة","54eeca38-0ae7-4c34-92c0-173568ba6ce9"]];
var SZ_PROPHET_BOOKS=[
["مولد النور وطفولة النبي ﷺ"],
["شباب النبي والأمين ﷺ"],
["بداية الوحي ونزول القرآن"],
["الدعوة في مكة والصبر العظيم"],
["الإسراء والمعراج والهجرة المباركة"],
["بناء المجتمع في المدينة المنورة"],
["غزوات الدفاع ودروس الشجاعة"],
["صلح الحديبية وفتح مكة"],
["أخلاق النبي ورحمته بالعالمين ﷺ"],
["حجة الوداع ووصايا النبي ﷺ"]];
function prophetBook(id){var m=String(id).match(/^prophet-(\d+)$/);if(!m)return null;var b=SZ_PROPHET_BOOKS[+m[1]-1];if(!b)return null;return{id:id,section:"books",title:b[0],body:"من سلسلة قصص الرسول ﷺ التعليمية، كتاب مصوّر من 30 صفحة، كل صفحة فيها صورة وكلام تعليمي ودروس وأنشطة.",video:"",link:"",fileUrl:"",fileData:"",fileName:"",fileType:"application/pdf",thumbnail:"",category:"قصص الرسول ﷺ",views:0,likes:0,shares:0,downloads:0,date:"",createdAt:""}}
function introPdfButton(p){return '<a class="book-download-btn" href="#" data-intro-pdf="'+esc(p.id)+'">'+ico('<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16"/>')+'<span>تنزيل الكتاب (PDF)</span></a>'}
function bindIntroPdfs(root){(root||document).querySelectorAll("[data-intro-pdf]").forEach(function(a){if(a.dataset.bound)return;a.dataset.bound="1";a.addEventListener("click",function(e){e.preventDefault();var id=a.getAttribute("data-intro-pdf");function go(){var d=(window.SZ_BOOK_INTRO_PDFS||{})[id];if(!d)return;var bin=atob(d.b64),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);var u=URL.createObjectURL(new Blob([arr],{type:"application/pdf"}));var l=document.createElement("a");l.href=u;l.download=d.name;document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000)}if(window.SZ_BOOK_INTRO_PDFS)go();else{var sc=document.createElement("script");sc.src="assets/book-intro-pdfs.js?v=polish12";sc.onload=go;document.body.appendChild(sc)}})})}
function prophetPdfButton(p){return '<a class="book-download-btn" href="#" data-prophet-pdf="'+esc(p.id)+'">'+ico('<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16"/>')+'<span>تنزيل الكتاب (PDF)</span></a>'}
function bindProphetPdfs(root){(root||document).querySelectorAll("[data-prophet-pdf]").forEach(function(a){if(a.dataset.bound)return;a.dataset.bound="1";a.addEventListener("click",function(e){e.preventDefault();var n=String(a.getAttribute("data-prophet-pdf")).replace("prophet-","");var old=a.innerHTML;a.innerHTML="<span>جارٍ تجهيز التنزيل…</span>";window.SZ_PROPHET_PDF=null;var sc=document.createElement("script");sc.src="assets/prophet-books/book-"+("0"+n).slice(-2)+".js?v=polish12";sc.onload=function(){try{var d=window.SZ_PROPHET_PDF;var bin=atob(d.b64),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);var u=URL.createObjectURL(new Blob([arr],{type:"application/pdf"}));var l=document.createElement("a");l.href=u;l.download=d.name;document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);a.innerHTML=old}catch(err){a.innerHTML="<span>تعذّر التنزيل، حاول مرة أخرى</span>"}};sc.onerror=function(){a.innerHTML="<span>تعذّر التنزيل، حاول مرة أخرى</span>"};document.body.appendChild(sc)})})}
function driveDownloadUrl(url){
 var m=String(url||"").match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^#]*id=)([A-Za-z0-9_-]+)/);
 return m?"https://drive.google.com/uc?export=download&id="+m[1]:"";
}
function bookDownloadUrl(p){
 var drive=driveDownloadUrl(p.link)||driveDownloadUrl(p.fileUrl);
 if(drive)return drive;
 if(p.fileUrl&&(/pdf/i.test(p.fileType||"")||/\.pdf(\?|#|$)/i.test(p.fileUrl)))return p.fileUrl;
 if(p.link&&(/\.pdf(\?|#|$)/i.test(p.link)||/muse\.ai\/files\//.test(p.link)))return p.link;
 return "";
}
function bookCoverUrl(p){return p.thumbnail||articleImage(p)||""}
function syntheticBook(id){
 var pb=prophetBook(id);if(pb)return pb;
 var i=SZ_BOOK_CATALOG.findIndex(function(b){return b[1]===String(id)});
 if(i<0)return null;
 return {id:id,section:"books",title:SZ_BOOK_CATALOG[i][0],body:"من مؤلفات الدكتور صلاح محروس سعيد زعرب العلمية.",
  video:"",link:"",fileUrl:"",fileData:"",fileName:"",fileType:"",thumbnail:"",category:"الكتب والمؤلفات",views:0,likes:0,shares:0,downloads:0,date:"",createdAt:""};
}
function bookDownloadHtml(p){
 if(String(p.id).indexOf("prophet-")===0)return '<p class="book-download-row">'+prophetPdfButton(p)+'</p>';
 var url=bookDownloadUrl(p);
 var dlIco=ico('<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16"/>');
 if(url)return '<p class="book-download-row"><a class="book-download-btn" href="'+esc(url)+'" target="_blank" rel="noopener" data-book-download="'+esc(p.id)+'">'+dlIco+'<span>تنزيل الكتاب (PDF)</span></a>'+
'</p>';
 return '<p class="book-download-row">'+introPdfButton(p)+'</p>';
}
function bookCoverHtml(p){
 var cover=bookCoverUrl(p);
 if(cover)return '<figure class="book-cover"><img src="'+esc(cover)+'" alt="غلاف كتاب '+esc(p.title)+'" loading="eager"></figure>';
 return '<div class="book-cover book-cover-default" role="img" aria-label="غلاف كتاب '+esc(p.title)+'"><span class="book-cover-orn" aria-hidden="true">'+ico('<path d="M5 3h13a1 1 0 0 1 1 1v17H6a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12"/>')+'</span><b>'+esc(p.title)+'</b><small>د. صلاح زعرب</small></div>';
}
function isRealPost(p){return !!p&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(p.id||""))}
var STAT_ICONS={
 views:ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'),
 likes:ico('<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>'),
 shares:ico('<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="5.5" r="2.5"/><circle cx="17" cy="18.5" r="2.5"/><path d="M8.2 10.8l6.6-4M8.2 13.2l6.6 4"/>'),
 comments:ico('<path d="M4 5h16v11H9l-5 4z"/>'),
 downloads:ico('<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16"/>')};
function postStats(p){
 var cc=isRealPost(p)?(commentCountMap[p.id]||0):0;
 return '<div class="post-stats" aria-label="إحصائيات التفاعل مع المنشور">'+
  '<span title="المشاهدات">'+STAT_ICONS.views+'<b>'+fmtNum(p.views)+'</b></span>'+
  '<span title="الإعجاب">'+STAT_ICONS.likes+'<b>'+fmtNum(p.likes)+'</b></span>'+
  '<span title="المشاركات">'+STAT_ICONS.shares+'<b>'+fmtNum(p.shares)+'</b></span>'+
  '<span title="التعليقات">'+STAT_ICONS.comments+'<b>'+fmtNum(cc)+'</b></span>'+
'</div>';
}
function readerInteractionHtml(p){
 return '<div class="watch-bar reader-bar"><div class="watch-meta">'+
  '<span>'+STAT_ICONS.views+'<b id="watchViews">'+fmtNum(p.views)+'</b> مشاهدة</span>'+
  '<span>'+ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>')+esc(p.date||"")+'</span>'+
  (p.category?'<span class="article-cat">'+esc(p.category)+'</span>':"")+'</div>'+
  '<div class="watch-actions">'+
  '<button type="button" class="watch-action like-action" id="likeBtn" aria-pressed="false">'+STAT_ICONS.likes+'<span>إعجاب</span><b class="action-count" id="likeCount">'+fmtNum(p.likes)+'</b></button>'+
  '<button type="button" class="watch-action share-action" id="shareBtn" aria-haspopup="dialog">'+STAT_ICONS.shares+'<span>مشاركة</span><b class="action-count" id="shareCount">'+fmtNum(p.shares)+'</b></button>'+
  '<button type="button" class="watch-action comment-action" id="commentsBtn">'+STAT_ICONS.comments+'<span>تعليق</span><b class="action-count" id="commentCount">٠</b></button>'+
  '</div></div>'+shareModalHtml()+'<div class="watch-toast" id="watchToast" role="status" hidden></div>';
}
function shareModalHtml(){
 var wa=ico('<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M9 9.5c.5 2.5 3 5 5.5 5.5l1-1.5 2.5 1c-.3 1.5-1.5 2.5-3 2.3C10 16.3 7.7 14 7.2 9c-.2-1.5.8-2.7 2.3-3l1 2.5z"/>');
 var fb=ico('<path d="M14 8h2.5V4.5H14A4.5 4.5 0 0 0 9.5 9v2.5H7V15h2.5v6H13v-6h2.5l.5-3.5h-3V9a1 1 0 0 1 1-1z"/>');
 var tg=ico('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>');
 var cp=ico('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>');
 return '<div class="share-modal" id="shareModal" hidden role="dialog" aria-modal="true" aria-label="مشاركة">'+
  '<div class="share-modal-card"><div class="share-modal-head"><h3>مشاركة</h3>'+
  '<button type="button" class="share-modal-close" id="shareModalClose" aria-label="إغلاق نافذة المشاركة">'+ico('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></div>'+
  '<div class="share-options">'+
  '<button type="button" class="share-option share-wa" data-share="whatsapp">'+wa+'<span>واتساب</span></button>'+
  '<button type="button" class="share-option share-fb" data-share="facebook">'+fb+'<span>فيسبوك</span></button>'+
  '<button type="button" class="share-option share-tg" data-share="telegram">'+tg+'<span>تليجرام</span></button>'+
  '<button type="button" class="share-option share-copy" data-share="copy">'+cp+'<span>نسخ الرابط</span></button>'+
  '</div></div></div>';
}
function commentsHtml(){
 return '<section class="watch-comments" id="commentsSection"><div class="comments-head"><h2>التعليقات</h2><span class="comments-total-badge" id="commentsTotal">٠</span></div>'+
  '<div id="commentsList" class="comments-list"><p class="watch-loading">جارٍ تحميل التعليقات…</p></div>'+
  '<form id="commentForm" class="comment-form"><h3>إضافة تعليق جديد</h3><label for="commentName">الاسم</label><input id="commentName" required maxlength="100" placeholder="اسمك الكريم">'+
  '<label for="commentBody">التعليق</label><textarea id="commentBody" rows="3" required maxlength="2000" placeholder="اكتب تعليقًا طيبًا نافعًا"></textarea>'+
  '<div class="err" id="commentErr" role="alert"></div><button class="btn publish-btn comment-send-btn" type="submit">'+ico('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>')+'<span>إرسال التعليق</span></button></form></section>';
}
var SiteStore={
  async listPosts(){var r=await sb.from("posts").select("*").order("created_at",{ascending:false});if(r.error)throw r.error;return (r.data||[]).map(normalizePost)},
  async getPost(id){var r=await sb.from("posts").select("*").eq("id",id).maybeSingle();if(r.error)throw r.error;return r.data?normalizePost(r.data):null},
  async rpc(name,id){var tries=[{p_post_id:id},{post_id:id},{id:id}];var last=null;
    for(var i=0;i<tries.length;i++){var r=await sb.rpc(name,tries[i]);if(!r.error)return r.data;last=r.error;
      if(!/function|argument|parameter|schema cache/i.test(String(r.error.message||"")))break;}
    throw last;},
  incrementViews(id){return this.rpc("increment_post_views",id)},
  incrementShares(id){return this.rpc("increment_post_shares",id)},
  toggleLike(id){return this.rpc("toggle_post_like",id)},
  async listComments(postId){var r=await sb.from("comments").select("*").eq("post_id",postId).order("created_at",{ascending:false});
    if(r.error)throw r.error;return (r.data||[]).map(normalizeComment)},
  async allComments(){var r=await sb.from("comments").select("*").order("created_at",{ascending:false});if(r.error)throw r.error;return r.data||[]},
  async addComment(postId,name,body,userId){
    var variants=[
      {post_id:postId,author_name:name,body:body,author_id:userId||null},
      {post_id:postId,author_name:name,body:body},
      {post_id:postId,name:name,body:body,author_id:userId||null},
      {post_id:postId,author_name:name,content:body,author_id:userId||null}];
    var last=null;
    for(var i=0;i<variants.length;i++){var r=await sb.from("comments").insert(variants[i]).select("*").single();
      if(!r.error)return normalizeComment(r.data);last=r.error;
      if(!/column|schema cache/i.test(String(r.error.message||"")))break;}
    throw last;},
  async deleteComment(id){var r=await sb.from("comments").delete().eq("id",id);if(r.error)throw r.error},
  async commentCounts(){var r=await sb.from("comments").select("post_id");if(r.error)throw r.error;
    var c={};(r.data||[]).forEach(function(x){c[x.post_id]=(c[x.post_id]||0)+1});return c},
  async myLike(postId,userId){var r=await sb.from("post_likes").select("post_id").eq("post_id",postId).eq("user_id",userId).maybeSingle();
    if(r.error)throw r.error;return !!r.data},
  async insertPost(data){var r=await sb.from("posts").insert(data).select("*").single();if(r.error)throw r.error;return normalizePost(r.data)},
  async updatePost(id,data){var r=await sb.from("posts").update(data).eq("id",id).select("*").single();if(r.error)throw r.error;return normalizePost(r.data)},
  async deletePost(id){var r=await sb.from("posts").delete().eq("id",id);if(r.error)throw r.error},
  async profiles(){var r=await sb.from("profiles").select("*").order("created_at",{ascending:false});if(r.error)throw r.error;return r.data||[]},
  async likes(){var r=await sb.from("post_likes").select("*");if(r.error)throw r.error;return r.data||[]},
  async listNews(activeOnly){var q=sb.from("news_ticker").select("*").order("created_at",{ascending:false});
    if(activeOnly)q=q.eq("active",true);var r=await q;if(r.error)throw r.error;return r.data||[]},
  async insertNews(data){var r=await sb.from("news_ticker").insert(data).select("*").single();if(r.error)throw r.error;return r.data},
  async updateNews(id,data){var r=await sb.from("news_ticker").update(data).eq("id",id).select("*").single();if(r.error)throw r.error;return r.data},
  async deleteNews(id){var r=await sb.from("news_ticker").delete().eq("id",id);if(r.error)throw r.error},
  async upload(file,folder){var ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"")||"bin";
    var path=folder+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,10)+"."+ext;
    var up=await sb.storage.from("media").upload(path,file,{contentType:file.type||undefined,upsert:false});
    if(up.error)throw up.error;return sb.storage.from("media").getPublicUrl(path).data.publicUrl}
};
function normalizeComment(c){return{id:c.id,postId:c.post_id,name:c.author_name||c.name||c.full_name||"زائر كريم",
 body:c.body||c.content||c.text||"",userId:c.user_id||c.author_id||null,createdAt:c.created_at||""}}
var DEFAULT_ARTICLES=[
 {id:"default-hujurat",title:"وقفات تربوية مع سورة الحجرات",cat:"تربية قرآنية",date:"29 ديسمبر 2026",image:"https://images.unsplash.com/photo-1585036156171-384164a8c675?auto=format&fit=crop&w=800&q=70",body:"تأخذنا سورة الحجرات في رحلة تربوية رفيعة لبناء المجتمع المؤمن على أسس الأدب مع الله ورسوله، وحسن الظن، وإصلاح ذات البين، حتى تستقيم العلاقات وتسمو الأخلاق.\n\nتعلّمنا السورة أن الكلمة مسؤولية، وأن التثبت قبل نقل الأخبار حماية للمجتمع من الفتنة، وأن الإصلاح بين الناس عبادة عظيمة تفتح أبواب المودة وتغلق أبواب الشقاق.\n\nوفي ختام هذه الوقفات يبقى الدرس الأكبر أن تقوى الله هي ميزان التفاضل الحقيقي، وأن حسن الخلق ثمرة الإيمان الصادق في الحياة اليومية."},
 {id:"default-thabat",title:"معاني الثبات والأمل في آيات القرآن الكريم",cat:"خواطر إيمانية",date:"29 ديسمبر 2026",image:"https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=800&q=70",body:"في آيات القرآن الكريم نور يهدي القلوب في أوقات الشدة، ومعانٍ عظيمة للثبات على الحق وحسن الظن بالله، تفتح للإنسان باب الأمل والطمأنينة مهما اشتدت الابتلاءات.\n\nيذكّرنا القرآن أن مع العسر يسرًا، وأن الصبر مفتاح الفرج، وأن القلوب إذا تعلقت بالله لم تنكسر أمام تقلبات الدنيا.\n\nفالثبات ليس جمودًا، بل يقين راسخ وعمل صالح ورضا بقضاء الله، والأمل وقود المؤمن في طريقه إلى ربه."}
];
function articleImage(p){
  var src=p.fileUrl||p.fileData||"",type=p.fileType||"";
  if(!src)return "";
  if(/^image\//.test(type)||/^data:image\//.test(src)||/\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(src))return src;
  return "";
}
function articleHref(a){return "articles.html?article="+encodeURIComponent(a.id)}
var ARTICLE_FALLBACKS=["https://images.unsplash.com/photo-1585036156171-384164a8c675?auto=format&fit=crop&w=800&q=70","https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=800&q=70","https://images.unsplash.com/photo-1512632578888-169bbbc64f33?auto=format&fit=crop&w=800&q=70","https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=800&q=70"];
function articleCard(a,idx){
  var eye=ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>');
  var href=articleHref(a);
  var fallback=ARTICLE_FALLBACKS[(idx||0)%ARTICLE_FALLBACKS.length];
  var faceCls=/التنمية البشرية/.test(a.title||"")?' class="article-focus-face"':"";
  var media='<span class="article-card-media"><img'+faceCls+' src="'+esc(a.image||fallback)+'" alt="'+esc(a.title)+'" loading="lazy" onerror="this.onerror=null;this.src=\''+fallback+'\'"></span>';
  return '<article class="article-card" data-article-href="'+esc(href)+'">'+media+'<span class="article-cat">'+esc(a.cat||"مقالات")+'</span>'+
   '<h3><a href="'+esc(href)+'">'+esc(a.title)+'</a></h3><p>'+esc(a.body||"")+'</p>'+
   (a.date?'<span class="article-date">'+esc(a.date)+'</span>':"")+postStats(a)+
   '<a class="article-read" href="'+esc(href)+'">اقرأ المقال ←<span class="article-eye" aria-hidden="true">'+eye+'</span></a></article>';
}
function combinedArticles(){
  var local=activePosts().filter(function(p){return p.section==="articles"||p.section==="people"})
    .map(function(p){return{id:String(p.id||p.title),section:p.section,title:p.title,cat:p.category||(p.section==="people"?"مقالات الناس":"المقالات"),category:p.category||"",body:p.body||"",date:p.date||"",image:articleImage(p),video:p.video||"",link:p.link||"",fileUrl:p.fileUrl||"",fileData:p.fileData||"",fileType:p.fileType||"",fileName:p.fileName||"",views:p.views||0,likes:p.likes||0,shares:p.shares||0}});
  var seen={};local.forEach(function(a){seen[a.title]=1;seen[a.id]=1});
  return local.concat(DEFAULT_ARTICLES.filter(function(a){return !seen[a.title]&&!seen[a.id]})
    .map(function(a){return{id:a.id,section:"articles",title:a.title,cat:a.cat,category:a.cat,body:a.body,date:a.date,image:a.image||"",video:"",link:"",views:0,likes:0,shares:0,isDefault:true}}));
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
  var allA=combinedArticles();
  var a=allA.filter(function(x){return String(x.id)===id})[0];
  if(!a){var def=DEFAULT_ARTICLES.filter(function(x){return x.id===id})[0];
    if(def)a=allA.filter(function(x){return x.title===def.title})[0];}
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
      '<div class="article-full-body">'+esc(a.body||"").replace(/\n/g,"<br>")+'</div>'+extra+
      '<div class="reader-interaction">'+readerInteractionHtml(a)+
      (isRealPost(a)?commentsHtml():'<p class="watch-empty-side">التفاعل والتعليقات على هذا المقال غير متاحة مؤقتًا، وستُتاح قريبًا بإذن الله.</p>')+
      '</div></article>'+backButton();
    watchState.post=a;watchState.liked=false;
    bindWatch(a);
    if(isRealPost(a)){loadWatchComments(a);countWatchView(a);}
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
document.addEventListener("keydown",function(e){if(e.key==="Escape"){closeLightbox();var sm=document.getElementById("shareModal");if(sm)sm.hidden=true;}});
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
function videoSource(p){
 var url=String((p&&p.video)||"").trim(),file=String((p&&p.fileUrl)||(p&&p.fileData)||"").trim(),yid=ytId(url);
 if(yid)return{kind:"iframe",src:"https://www.youtube-nocookie.com/embed/"+yid+"?rel=0&modestbranding=1",external:"https://www.youtube.com/watch?v="+yid};
 var vm=url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
 if(vm)return{kind:"iframe",src:"https://player.vimeo.com/video/"+vm[1],external:url};
 var gd=url.match(/drive\.google\.com\/file\/d\/([^/]+)/i)||url.match(/drive\.google\.com\/open\?id=([^&]+)/i);
 if(gd)return{kind:"iframe",src:"https://drive.google.com/file/d/"+gd[1]+"/preview",external:url};
 if(/\.(mp4|webm|mov)(\?|#|$)/i.test(url))return{kind:"video",src:url,external:url};
 if(file&&(/^video\//.test(p.fileType||"")||/^data:video\//.test(file)||/\.(mp4|webm|mov)(\?|#|$)/i.test(file)))return{kind:"video",src:file,external:file};
 if(url)return{kind:"link",src:url,external:url};
 return null;
}
function playerHtml(p){
 var v=videoSource(p);if(!v)return '<div class="watch-noplayer">لا يوجد ملف مرئي مرفق بهذه المادة بعد.</div>';
 if(v.kind==="iframe")return '<iframe src="'+esc(v.src)+'" title="'+esc(p.title)+'" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"></iframe>';
 if(v.kind==="video")return '<video controls playsinline preload="metadata" src="'+esc(v.src)+'" poster="'+esc(postThumb(p)||sectionPhoto(p.section))+'" onloadedmetadata="window.__szVideoMeta&&window.__szVideoMeta(this)"></video>';
 return '<div class="watch-noplayer">هذا الرابط لا يقبل التضمين المباشر، ويمكن فتحه في نافذة جديدة.</div>';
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
  var href=postHref(p),thumb=postThumb(p);
  var media=thumb?'<a class="post-card-media" href="'+esc(href)+'"><img src="'+esc(thumb)+'" alt="'+esc(p.title)+'" loading="lazy"></a>':"";
  return '<article class="post post-card" data-post-href="'+esc(href)+'">'+media+
    '<h3><a href="'+esc(href)+'">'+esc(p.title)+'</a></h3><div class="meta">'+esc(p.date)+'</div>'+
    (p.body?'<p class="post-excerpt">'+esc(p.body)+'</p>':"")+postStats(p)+
    '<a class="article-read" href="'+esc(href)+'">قراءة المنشور ←<span class="article-eye" aria-hidden="true">'+STAT_ICONS.views+'</span></a></article>';
}
function renderVideoFilters(box,allVideos){
  var host=document.getElementById("szVideoFilters");
  if(!host){host=document.createElement("div");host.id="szVideoFilters";host.className="sz-video-filters";host.setAttribute("role","group");host.setAttribute("aria-label","تصفية المرئيات");box.parentNode.insertBefore(host,box);}
  var opts=[["all","الكل"],["video","المرئيات"],["lessons","الدروس"],["lectures","المحاضرات"],["sermons","الخطب"],["fatwas","الفتاوى"]];
  var cur=window.__szVideoFilter||"all";
  host.innerHTML=opts.filter(function(o){return o[0]==="all"||allVideos.some(function(p){return p.section===o[0]})}).map(function(o){
    return '<button type="button" class="sz-filter-chip'+(cur===o[0]?" on":"")+'" data-vfilter="'+o[0]+'" aria-pressed="'+(cur===o[0])+'">'+o[1]+'</button>';}).join("");
  host.querySelectorAll("[data-vfilter]").forEach(function(b){b.onclick=function(){window.__szVideoFilter=b.getAttribute("data-vfilter");render();};});
}

/* ---------- Library (library.html) ---------- */
var LIB_CATS={quran:"قرآنيات",self:"تطوير الذات",thought:"الفكر والوعي",research:"أبحاث",prophet:"قصص الرسول ﷺ"};
function bookCategoryKey(p){
 if(String(p.id).indexOf("prophet-")===0)return "prophet";
 var t=String(p.title||"")+" "+String(p.category||"");
 if(/قرآن|سورة|الفاتحة|الحجرات|يوسف|الفرقان|آيات|القاعدة/.test(t))return "quran";
 if(/نفسك|نفسي|التواصل|الاتصال|القرارات|صلاة|المشتاقين|بأعيننا/.test(t))return "self";
 if(/الاحتجاج|الفقه|التطبيع|الولاء|مفاهيم|غزة|إسرائيل/.test(t))return "research";
 return "thought";
}
function libraryBooks(){
 var posts=activePosts().filter(function(p){return p.section==="books"});
 var byId={};posts.forEach(function(p){byId[String(p.id)]=p});
 var out=SZ_BOOK_CATALOG.map(function(b){
   return byId[b[1]]||syntheticBook(b[1])||{id:b[1],section:"books",title:b[0],body:"",views:0,likes:0,shares:0};
 });
 posts.forEach(function(p){
   if(!SZ_BOOK_CATALOG.some(function(b){return b[1]===String(p.id)}))out.push(p);
 });
 SZ_PROPHET_BOOKS.forEach(function(b,i){out.push(prophetBook("prophet-"+(i+1)))});
 return out;
}
function libraryCard(p){
 var href="post.html?id="+encodeURIComponent(p.id);
 var cover=bookCoverUrl(p);
 var coverHtml=cover?'<img src="'+esc(cover)+'" alt="غلاف كتاب '+esc(p.title)+'" loading="lazy" decoding="async">'
  :'<span class="library-cover-default"><b>'+esc(p.title)+'</b><small>د. صلاح زعرب</small></span>';
 var excerpt=String(p.body||"من مؤلفات الدكتور صلاح محروس سعيد زعرب العلمية.").replace(/\s+/g," ").slice(0,140);
 var url=bookDownloadUrl(p);
 var dl=String(p.id).indexOf("prophet-")===0?prophetPdfButton(p).replace('book-download-btn','book-download-btn library-dl'):url?'<a class="book-download-btn library-dl" href="'+esc(url)+'" target="_blank" rel="noopener" data-book-download="'+esc(p.id)+'">'+STAT_ICONS.downloads+'<span>تنزيل الكتاب (PDF)</span></a>'
  :introPdfButton(p).replace('book-download-btn','book-download-btn library-dl');
 var cc=isRealPost(p)?(commentCountMap[p.id]||0):0;
 return '<article class="library-card" data-lib-cat="'+bookCategoryKey(p)+'">'
  +'<a class="library-cover" href="'+esc(href)+'" aria-label="تفاصيل كتاب '+esc(p.title)+'">'+coverHtml+'</a>'
  +'<div class="library-card-body"><span class="library-cat">'+LIB_CATS[bookCategoryKey(p)]+'</span>'
  +'<h3><a href="'+esc(href)+'">'+esc(p.title)+'</a></h3><p>'+esc(excerpt)+'</p>'
  +'<div class="post-stats library-stats"><span title="المشاهدات">'+STAT_ICONS.views+'<b>'+fmtNum(p.views)+'</b></span>'
  +'<span title="الإعجاب">'+STAT_ICONS.likes+'<b>'+fmtNum(p.likes)+'</b></span>'
  +'<span title="التعليقات">'+STAT_ICONS.comments+'<b>'+fmtNum(cc)+'</b></span></div>'
  +'<div class="library-actions"><a class="library-details" href="'+esc(href)+'">تفاصيل الكتاب</a>'+dl+'</div>'
  +'</div></article>';
}
function renderLibrary(){
 var grid=document.getElementById("libraryGrid");if(!grid)return;
 var q=((document.getElementById("librarySearch")||{}).value||"").trim();
 var f=window.__szLibFilter||"all";
 var books=libraryBooks().filter(function(p){
   if(f!=="all"&&bookCategoryKey(p)!==f)return false;
   if(q&&String(p.title).indexOf(q)<0&&String(p.body||"").indexOf(q)<0)return false;
   return true;
 });
 grid.innerHTML=books.length?books.map(libraryCard).join("")
  :'<p class="library-empty">لا توجد كتب مطابقة لبحثكم.</p>';
 var cnt=document.getElementById("libraryCount");
 if(cnt)cnt.textContent="عرض "+fmtNum(books.length)+" من "+fmtNum(libraryBooks().length)+" كتابًا";
 bindIntroPdfs(grid);bindProphetPdfs(grid);
 grid.querySelectorAll("[data-book-download]").forEach(function(a){
   a.addEventListener("click",function(){
     var p=libraryBooks().filter(function(x){return String(x.id)===a.getAttribute("data-book-download")})[0];
     if(p)countBookDownload(p);
   });
 });
 if(!grid.dataset.bound){
   grid.dataset.bound="1";
   var inp=document.getElementById("librarySearch");
   if(inp)inp.addEventListener("input",renderLibrary);
   document.querySelectorAll("[data-lib-filter]").forEach(function(b){
     b.onclick=function(){
       window.__szLibFilter=b.getAttribute("data-lib-filter");
       document.querySelectorAll("[data-lib-filter]").forEach(function(x){
         var on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on?"true":"false");
       });
       renderLibrary();
     };
   });
 }
}
function otherBooksHtml(current){
 var others=libraryBooks().filter(function(p){return String(p.id)!==String(current.id)}).slice(0,4);
 if(!others.length)return "";
 return '<section class="other-books"><h2>كتب أخرى قد تعجبك</h2><div class="library-grid other-grid">'
  +others.map(libraryCard).join("")+'</div></section>';
}
function render(){
  try{bindIntroPdfs(document);bindProphetPdfs(document);}catch(e){}
  try{renderArticles();}catch(e){}
  try{renderLibrary();}catch(e){}
  var posts=activePosts().filter(function(p){return p.section!=="section-covers"});applySectionCovers();
  document.querySelectorAll(".local-posts").forEach(function(box){
    var sec=box.getAttribute("data-section");
    var mine=posts.filter(function(p){return p.section===sec});
    var shown=mine;
    if(sec==="video"||sec==="lessons"||sec==="lectures"){
      var allVideos=posts.filter(function(p){return !!videoSource(p)});
      if(sec==="video"){
        shown=allVideos;
        var f=window.__szVideoFilter||"all";
        if(f!=="all")shown=shown.filter(function(p){return p.section===f});
        renderVideoFilters(box,allVideos);
      }else if(!mine.some(function(p){return !!videoSource(p)})){
        shown=mine.concat(allVideos);
      }
      box.innerHTML=shown.map(function(p,i){return videoSource(p)?videoCard(p,i):postHtml(p)}).join("");
    }else{
      box.innerHTML=mine.map(postHtml).join("");
    }
    var empty=document.querySelector('[data-empty-for="'+sec+'"]');
    if(empty)empty.style.display=shown.length?"none":"";
  });
  document.querySelectorAll("[data-post-href]").forEach(function(card){
    card.onclick=function(e){if(!e.target.closest("a,button"))location.href=card.getAttribute("data-post-href");};
  });
}
/* ---------- Dashboard ---------- */
var currentSection=null,editingId=null;
function showPanel(on){
  var panel=document.getElementById("panel"),form=document.getElementById("authCard");
  if(panel){panel.classList.toggle("open",!!on);panel.hidden=!on;panel.setAttribute("aria-hidden",on?"false":"true");}
  if(form)form.style.display=on?"none":"";
  var mp=document.getElementById("memberPanel");if(mp&&on)mp.hidden=true;
  var wrap=document.getElementById("loginWrap");
  if(wrap)wrap.classList.toggle("wide",!!on);
  document.body.classList.toggle("panel-open",!!on);
  if(on)showDashHome(); else closeDrawer();
}
function counts(){
  var c={};activePosts().filter(function(p){return p.section!=="section-covers"}).forEach(function(p){c[p.section]=(c[p.section]||0)+1});return c;
}
function showDashHome(){
  hideAssistAdmin();
  currentSection=null;
  var home=document.getElementById("dashHome"),sec=document.getElementById("dashSection");
  if(home)home.hidden=false; if(sec)sec.hidden=true;
  var sp=document.getElementById("dashStatsPanel");if(sp)sp.hidden=true;statsOpen=false;
  var np=document.getElementById("dashNewsPanel");if(np)np.hidden=true;newsOpen=false;buildDrawer();var cp=document.getElementById("dashCoversPanel");if(cp)cp.hidden=true;coversOpen=false;
  var c=counts(),total=activePosts().filter(function(p){return p.section!=="section-covers"}).length;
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
  if(ov)ov.classList.toggle("active",!currentSection&&!statsOpen);
  var stb=document.getElementById("dashStatsBtn");
  if(stb)stb.classList.toggle("active",!!statsOpen);
  var nwb=document.getElementById("dashNewsBtn");
  if(nwb)nwb.classList.toggle("active",!!newsOpen);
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
  hideAssistAdmin();
  var s=SECTIONS.filter(function(x){return x.key===key})[0];if(!s)return;
  currentSection=s;
  closeDrawer();
  document.getElementById("dashHome").hidden=true;
  document.getElementById("dashSection").hidden=false;
  var sp2=document.getElementById("dashStatsPanel");if(sp2)sp2.hidden=true;statsOpen=false;
  var np2=document.getElementById("dashNewsPanel");if(np2)np2.hidden=true;newsOpen=false;var cp=document.getElementById("dashCoversPanel");if(cp)cp.hidden=true;coversOpen=false;
  var tf=document.getElementById("thumbField"),cf=document.getElementById("categoryField");
  if(tf)tf.hidden=!(s.key==="video"||s.key==="lessons"||s.key==="lectures");if(cf)cf.hidden=!(s.key==="video"||s.key==="lessons"||s.key==="lectures");
  var bf=document.getElementById("bookFields");if(bf)bf.hidden=s.key!=="books";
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
  clearFilePreview();clearThumbPreview();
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
      var bd=document.getElementById("pBookDrive");if(bd)bd.value=(post.link&&/drive\.google\.com/.test(post.link))?post.link:"";
      var pc=document.getElementById("pCategory");if(pc)pc.value=post.category||"";
      clearThumbPreview();
      var tp0=document.getElementById("thumbPreview");
      if(tp0&&postThumb(post)){tp0.hidden=false;tp0.innerHTML='<img src="'+esc(postThumb(post))+'" alt="">صورة الواجهة الحالية';}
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
  if(panel){panel.classList.remove("open");panel.hidden=true;panel.setAttribute("aria-hidden","true");}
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
  initAnalytics();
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
      thumbnail_url:existing?existing.thumbnail||null:null,
      category:currentSection.key==="video"?((document.getElementById("pCategory")||{}).value||"").trim()||null:(existing?existing.category||null:null),
      updated_at:new Date().toISOString()
    };
    var btn=document.getElementById("publishBtn");
    if(btn)btn.disabled=true;
    try{
      var thumbEl=document.getElementById("pThumb");
      var thumbFile=thumbEl&&thumbEl.files&&thumbEl.files[0];
      if(currentSection.key==="video"&&thumbFile){
        if(!/^image\//.test(thumbFile.type))throw new Error("invalid thumbnail");
        data.thumbnail_url=await SiteStore.upload(thumbFile,"thumbnails");
      }else if(currentSection.key==="video"&&!data.thumbnail_url){
        data.thumbnail_url=ytThumb(data.video_url)||null;
      }
      if(currentSection.key==="books"){
        var driveEl=document.getElementById("pBookDrive");
        var driveVal=driveEl?driveEl.value.trim():"";
        if(driveVal)data.link_url=driveVal;
        var coverEl=document.getElementById("pBookCover");
        var coverFile=coverEl&&coverEl.files&&coverEl.files[0];
        if(coverFile){
          if(!/^image\//.test(coverFile.type))throw new Error("invalid cover");
          if(coverFile.size>MAX_FILE)throw new Error("cover too large");
          data.thumbnail_url=await SiteStore.upload(coverFile,"books/covers");
        }
        var pdfEl=document.getElementById("pBookPdf");
        var pdfFile=pdfEl&&pdfEl.files&&pdfEl.files[0];
        if(pdfFile){
          if(!/pdf/i.test(pdfFile.type)&&!/\.pdf$/i.test(pdfFile.name))throw new Error("invalid pdf");
          if(pdfFile.size>MAX_FILE)throw new Error("pdf too large");
          data.file_url=await SiteStore.upload(pdfFile,"books/pdf");
          data.file_name=pdfFile.name;data.file_type="application/pdf";
        }
      }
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

/* ---------- Video system, watch page, statistics ---------- */
var statsOpen=false,statsData={comments:[],profiles:[],likes:[]},statsChannel=null,statsTimer=null,statsRefreshQueued=false,watchState={post:null,comments:[],liked:false};
function clearThumbPreview(){var pv=document.getElementById("thumbPreview");if(pv){pv.hidden=true;pv.innerHTML=""}
  var ti=document.getElementById("pThumb");if(ti)ti.value="";}
function videoCard(p,index){
  var thumb=postThumb(p);
  var vs=videoSource(p);
  var media=thumb?'<img src="'+esc(thumb)+'" alt="'+esc(p.title)+'" loading="lazy" onerror="this.onerror=null;if(this.src.indexOf(\'maxresdefault\')>-1)this.src=this.src.replace(\'maxresdefault\',\'hqdefault\');else this.src=\''+sectionPhoto("video")+'\'">'
    :(vs&&vs.kind==="video"?'<video class="video-thumb-frame" muted playsinline preload="none" src="'+esc(vs.src)+'#t=0.5" poster="'+esc(sectionPhoto(p.section))+'" aria-hidden="true"></video>'
    :'<img src="'+esc(sectionPhoto(p.section))+'" alt="'+esc(p.title)+'" loading="lazy">');
  var badge=p.category||(p.section==="lessons"?"درس "+fmtNum((index||0)+1):"مادة مرئية");
  return '<article class="video-card course-card"><a class="video-thumb" href="watch.html?id='+encodeURIComponent(p.id)+'" aria-label="مشاهدة '+esc(p.title)+'">'+media+
   '<span class="video-duration">'+esc(badge)+'</span><span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span></a>'+
   '<div class="video-card-body">'+(p.category?'<span class="article-cat">'+esc(p.category)+'</span>':"")+
   '<h3><a href="watch.html?id='+encodeURIComponent(p.id)+'">'+esc(p.title)+'</a></h3>'+
   (p.body?'<p class="course-excerpt">'+esc(p.body)+'</p>':"")+
   '<p class="video-meta">'+ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>')+
   '<span>'+fmtNum(p.views)+' مشاهدة</span><span aria-hidden="true">•</span><span>'+esc(p.date)+'</span></p>'+postStats(p)+'</div></article>';
}
function suggestedCard(p){
  var thumb=postThumb(p);
  return '<a class="suggested-item" href="watch.html?id='+encodeURIComponent(p.id)+'">'+
   '<span class="suggested-thumb">'+(thumb?'<img src="'+esc(thumb)+'" alt="" loading="lazy" onerror="this.onerror=null;if(this.src.indexOf(\'maxresdefault\')>-1)this.src=this.src.replace(\'maxresdefault\',\'hqdefault\');else this.src=\''+sectionPhoto("video")+'\'">':(function(){var vs=videoSource(p);return vs&&vs.kind==="video"?'<video class="video-thumb-frame" muted playsinline preload="none" src="'+esc(vs.src)+'#t=0.5" poster="'+esc(sectionPhoto(p.section))+'" aria-hidden="true"></video>':'<img src="'+esc(sectionPhoto(p.section))+'" alt="" loading="lazy">';})())+'</span>'+
   '<span class="suggested-text"><b>'+esc(p.title)+'</b><small>'+fmtNum(p.views)+' مشاهدة • '+fmtNum(p.likes)+' إعجاب • <span class="suggested-date">'+esc(p.date)+'</span></small></span></a>';
}
function setSeo(title,desc,url,type,ld){try{document.title=title;function meta(sel,attr,val){var m=document.querySelector(sel);if(m)m.setAttribute(attr,val)}
 meta('meta[name="description"]',"content",desc);meta('meta[property="og:title"]',"content",title);meta('meta[property="og:description"]',"content",desc);
 meta('meta[property="og:url"]',"content",url);meta('meta[property="og:type"]',"content",type||"website");
 var c=document.querySelector('link[rel="canonical"]');if(c)c.setAttribute("href",url);
 var old=document.getElementById("szDynamicLd");if(old)old.remove();
 if(ld){var s=document.createElement("script");s.type="application/ld+json";s.id="szDynamicLd";s.textContent=JSON.stringify(ld);document.head.appendChild(s);}}catch(e){}}

async function renderWatch(){
  var root=document.getElementById("watchRoot");if(!root)return;
  var id=new URLSearchParams(location.search).get("id");
  if(!id){root.innerHTML='<div class="empty elegant-empty"><p>لم تُحدَّد المادة المرئية المطلوبة.</p></div>';return;}
  var post=activePosts().filter(function(p){return String(p.id)===String(id)})[0]||null;
  if(!post&&sb){try{post=await SiteStore.getPost(id)}catch(e){}}
  if(!post){root.innerHTML='<div class="empty elegant-empty"><p>المادة المرئية غير موجودة أو حُذفت.</p></div>';return;}
  watchState.post=post;
  document.title=post.title+" | موقع د. صلاح زعرب";updatePostSeo(post);
  var player=playerHtml(post),source=videoSource(post);setSeo(post.title+" | موقع د. صلاح زعرب",String(post.body||post.title).slice(0,160),"https://salahzarab.com/watch.html?id="+encodeURIComponent(post.id),"video.other",{"@context":"https://schema.org","@type":"VideoObject",name:post.title,description:String(post.body||post.title).slice(0,300),uploadDate:post.createdAt||undefined,thumbnailUrl:postThumb(post)||undefined,author:{"@type":"Person",name:"د. صلاح زعرب"}});
  var others=activePosts().filter(function(p){return videoSource(p)&&String(p.id)!==String(post.id)});
  var longBody=(post.body||"").length>280;
  root.innerHTML=
   '<div class="watch-layout"><div class="watch-main-col">'+
   '<div class="watch-player'+(/\/shorts\//.test(post.video||"")?" vertical":"")+'" style="--sz-poster:url(\''+esc(postThumb(post)||sectionPhoto(post.section))+'\')">'+player+'</div>'+(source&&source.external?'<p class="watch-external"><a class="btn watch-external-btn" href="'+esc(source.external)+'" target="_blank" rel="noopener">فتح الفيديو في نافذة جديدة</a></p>':"")+
   '<h1 class="watch-title">'+esc(post.title)+'</h1>'+
   readerInteractionHtml(post)+
   '<div class="watch-desc"><p id="watchDescText"'+(longBody?' class="clamped"':"")+'>'+esc(post.body||"لا يوجد وصف مرفق بهذه المادة.").replace(/\n/g,"<br>")+'</p>'+
   (longBody?'<button type="button" class="watch-more" id="descToggle">عرض المزيد</button>':"")+'</div>'+
   commentsHtml()+
   '</div><aside class="watch-side"><h2>دروس وفيديوهات أخرى</h2>'+
   (others.length?others.map(suggestedCard).join(""):'<p class="watch-empty-side">لا توجد مواد مرئية أخرى منشورة بعد.</p>')+
   '</aside></div>';
  bindWatch(post);
  loadWatchComments(post);
  countWatchView(post);
}
function toast(msg){var t=document.getElementById("watchToast");if(!t)return;t.textContent=msg;t.hidden=false;
  setTimeout(function(){t.hidden=true},3200);}
async function countWatchView(post){
  var key="salah_viewed_"+post.id;
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,"1")}catch(e){}
  if(!sb)return;
  try{var v=await SiteStore.incrementViews(post.id);
    post.views=(typeof v==="number")?v:(post.views+1);
    var el=document.getElementById("watchViews");if(el)el.textContent=fmtNum(post.views);
  }catch(e){}
}
function bindWatch(post){
  var dt=document.getElementById("descToggle");
  if(dt)dt.onclick=function(){var p=document.getElementById("watchDescText");var c=p.classList.toggle("clamped");
    dt.textContent=c?"عرض المزيد":"عرض أقل";};
  var cb=document.getElementById("commentsBtn");
  if(cb)cb.onclick=function(){var s=document.getElementById("commentsSection");
    if(s)s.scrollIntoView({behavior:"smooth"});
    setTimeout(function(){var ta=document.getElementById("commentBody");if(ta)ta.focus({preventScroll:true});},650);};
  var lb=document.getElementById("likeBtn");
  if(lb&&sb&&isRealPost(post))sb.auth.getSession().then(async function(r){
    if(r.data&&r.data.session){try{watchState.liked=await SiteStore.myLike(post.id,r.data.session.user.id);
      lb.classList.toggle("on",watchState.liked);lb.setAttribute("aria-pressed",watchState.liked?"true":"false");}catch(e){}}
  }).catch(function(){});
  if(lb)lb.onclick=async function(){
    if(!isRealPost(post)){toast("التفاعل مع هذا المنشور غير متاح مؤقتًا، وسيُتاح قريبًا بإذن الله.");return;}
    if(!sb){toast("تعذّر الاتصال بالخادم، حاول مرة أخرى.");return;}
    var sess=await sb.auth.getSession();
    if(!sess.data||!sess.data.session){toast("سجّل الدخول أولًا لتتمكن من الإعجاب بهذه المادة.");return;}
    lb.disabled=true;
    try{var r=await SiteStore.toggleLike(post.id);
      var liked=null,count=null;
      if(r&&typeof r==="object"){liked=(r.liked!==undefined?r.liked:(r.is_liked!==undefined?r.is_liked:null));
        count=(r.likes!==undefined?r.likes:(r.like_count!==undefined?r.like_count:null));}
      if(typeof r==="boolean")liked=r;
      if(liked===null)liked=!watchState.liked;
      watchState.liked=!!liked;
      post.likes=(count!==null&&count!==undefined)?+count:Math.max(0,post.likes+(watchState.liked?1:-1));
      lb.classList.toggle("on",watchState.liked);lb.setAttribute("aria-pressed",watchState.liked?"true":"false");
      if(watchState.liked){lb.classList.remove("pop");void lb.offsetWidth;lb.classList.add("pop");}
      document.getElementById("likeCount").textContent=fmtNum(post.likes);
    }catch(e){toast(arabicError(e,"تعذّر تسجيل الإعجاب، حاول مرة أخرى."));}
    finally{lb.disabled=false;}
  };
  var sh=document.getElementById("shareBtn");
  var shareModal=document.getElementById("shareModal");
  function closeShare(){if(shareModal)shareModal.hidden=true;}
  async function countShare(){
    if(sb&&isRealPost(post)){try{var v=await SiteStore.incrementShares(post.id);
      post.shares=(typeof v==="number")?v:(post.shares+1);
      var el=document.getElementById("shareCount");if(el)el.textContent=fmtNum(post.shares);}catch(e){}}
  }
  if(sh)sh.onclick=function(){if(shareModal)shareModal.hidden=false;};
  if(shareModal){
    shareModal.addEventListener("click",function(e){if(e.target===shareModal)closeShare();});
    var sc=document.getElementById("shareModalClose");if(sc)sc.onclick=closeShare;
    shareModal.querySelectorAll("[data-share]").forEach(function(b){
      b.onclick=async function(){
        var url=location.href,title=post.title||"";
        var kind=b.getAttribute("data-share");
        if(kind==="copy"){
          try{await navigator.clipboard.writeText(url);
            toast(post.section==="video"?"تم نسخ رابط الفيديو بنجاح":"تم نسخ رابط المنشور بنجاح");
            await countShare();
          }catch(e){toast("تعذّر نسخ الرابط، انسخه من شريط العنوان.");}
          closeShare();return;
        }
        var target="";
        if(kind==="whatsapp")target="https://wa.me/?text="+encodeURIComponent(title+"\n"+url);
        else if(kind==="facebook")target="https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url);
        else if(kind==="telegram")target="https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(title);
        if(target)window.open(target,"_blank","noopener");
        await countShare();closeShare();
      };
    });
  }
  var form=document.getElementById("commentForm");
  if(form){
    if(sb)sb.auth.getSession().then(async function(r){
      if(r.data&&r.data.session){currentUser=r.data.session.user;
        var prof=await fetchProfile(currentUser);currentProfile=prof;
        var nm=document.getElementById("commentName");
        if(nm&&!nm.value)nm.value=(prof&&prof.full_name)||(currentUser.user_metadata&&currentUser.user_metadata.full_name)||"";}
    }).catch(function(){});
    form.addEventListener("submit",async function(e){
      e.preventDefault();
      var name=document.getElementById("commentName").value.trim();
      var body=document.getElementById("commentBody").value.trim();
      var err=document.getElementById("commentErr");err.textContent="";
      if(!name||!body){err.textContent="أدخل الاسم ونص التعليق.";return;}
      if(!sb||!isRealPost(post)){err.textContent="التعليق على هذا المنشور غير متاح مؤقتًا، وسيُتاح قريبًا بإذن الله.";return;}
      var btn=form.querySelector("button[type=submit]");btn.disabled=true;
      try{
        var sess=await sb.auth.getSession();
        var uid=sess.data&&sess.data.session?sess.data.session.user.id:null;
        var c=await SiteStore.addComment(post.id,name,body,uid);
        watchState.comments.unshift(c);commentCountMap[post.id]=(commentCountMap[post.id]||0)+1;renderComments();
        document.getElementById("commentBody").value="";
        toast("تم نشر تعليقك بنجاح");
      }catch(ex){err.textContent=arabicError(ex,"تعذّر نشر التعليق، حاول مرة أخرى.");}
      finally{btn.disabled=false;}
    });
  }
}
async function loadWatchComments(post){
  if(!sb){watchState.comments=[];renderComments();return;}
  try{watchState.comments=await SiteStore.listComments(post.id);}
  catch(e){watchState.comments=[];}
  renderComments();
}
function renderComments(){
  var list=document.getElementById("commentsList");if(!list)return;
  var n=watchState.comments.length;
  ["commentCount","commentsTotal"].forEach(function(id){var el=document.getElementById(id);if(el)el.textContent=fmtNum(n)});
  list.innerHTML=n?watchState.comments.map(function(c){
    var initial=(c.name||"ز").trim().charAt(0)||"ز";
    var when=c.createdAt?new Date(c.createdAt).toLocaleString("ar-EG-u-nu-latn",{day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit"}):"";
    return '<article class="comment-card"><span class="comment-avatar" aria-hidden="true">'+esc(initial)+'</span>'+
     '<div><div class="comment-head"><b>'+esc(c.name)+'</b><small>'+esc(when)+'</small></div>'+
     '<p>'+esc(c.body).replace(/\n/g,"<br>")+'</p></div></article>';
  }).join(""):'<p class="watch-empty-side">لا توجد تعليقات بعد، كن أول من يعلّق بكلمة طيبة.</p>';
}
/* ---------- Generic post reader (all sections) ---------- */

function szSessionId(){
 try{var k="sz_session_id",v=sessionStorage.getItem(k);
  if(!v){v=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"s-"+Date.now()+"-"+Math.random().toString(36).slice(2,12);sessionStorage.setItem(k,v);}
  return v;}catch(e){return "s-anon";}
}
function countBookDownload(post){countWatchView(post);}
var szPresenceChannel=null,szOnlineCount=0;
function siteCounterPost(){
 var list=(remoteLoaded?remotePosts:load());
 return list.filter(function(p){return p.section==="contact"&&isRealPost(p)})[0]||null;
}
var szTapCounting=false;
async function countSiteTapOnce(){
 if(szTapCounting)return;
 try{if(sessionStorage.getItem("sz_site_tap_counted"))return;}catch(e){}
 if(!sb)return;
 szTapCounting=true;
 try{
  if(!remoteLoaded)await fetchPosts();
  var counter=siteCounterPost();
  if(counter){
   await SiteStore.incrementViews(counter.id);
   counter.views=(counter.views||0)+1;
   try{sessionStorage.setItem("sz_site_tap_counted","1");}catch(e){}
  }
 }catch(e){}
 szTapCounting=false;
}
function initAnalytics(){
 if(window.__szAnalytics)return;window.__szAnalytics=true;
 document.addEventListener("pointerdown",function(){countSiteTapOnce();},{passive:true});
 if(!sb)return;
 try{
  szPresenceChannel=sb.channel("site-presence",{config:{presence:{key:szSessionId()}}});
  szPresenceChannel.on("presence",{event:"sync"},function(){
    try{szOnlineCount=Object.keys(szPresenceChannel.presenceState()).length;}catch(e){}
    var el=document.getElementById("liveOnline");if(el)el.textContent=fmtNum(szOnlineCount);
  }).subscribe(function(status){
    if(status==="SUBSCRIBED")szPresenceChannel.track({page:location.pathname,at:new Date().toISOString()});
  });
 }catch(e){}
}
function updatePostSeo(post){try{var desc=String(post.body||post.title).replace(/\s+/g," ").slice(0,160);var url="https://salahzarab.com/post.html?id="+encodeURIComponent(post.id);function set(sel,attr,val){var e=document.querySelector(sel);if(e)e.setAttribute(attr,val)}set('meta[name="description"]',"content",desc);set('meta[property="og:title"]',"content",post.title+" | موقع د. صلاح زعرب");set('meta[property="og:description"]',"content",desc);set('meta[property="og:url"]',"content",url);set('link[rel="canonical"]',"href",url);var old=document.getElementById("postSchema");if(old)old.remove();var sc=document.createElement("script");sc.type="application/ld+json";sc.id="postSchema";sc.textContent=JSON.stringify({"@context":"https://schema.org","@type":post.section==="books"?"Book":"Article","name":post.title,"description":desc,"url":url,"inLanguage":"ar","author":{"@type":"Person","name":"د. صلاح زعرب","url":"https://salahzarab.com/bio.html"}});document.head.appendChild(sc)}catch(e){}}
async function renderPostReader(){
  var root=document.getElementById("postRoot");if(!root)return;
  var id=new URLSearchParams(location.search).get("id");
  if(!id){root.innerHTML='<div class="empty elegant-empty"><p>لم يُحدَّد المنشور المطلوب.</p><div class="empty-actions"><a class="btn" href="index.html">العودة إلى الرئيسية</a></div></div>';return;}
  var post=activePosts().filter(function(p){return String(p.id)===String(id)})[0]||null;
  if(!post&&sb&&isRealPost({id:id})){try{post=await SiteStore.getPost(id)}catch(e){}}
  if(!post)post=syntheticBook(id);
  if(!post){
    root.innerHTML=sb&&!remoteLoaded?'<div class="watch-loading">جارٍ تحميل المنشور…</div>'
      :'<div class="empty elegant-empty"><p>المنشور غير موجود أو حُذف.</p><div class="empty-actions"><a class="btn" href="index.html">العودة إلى الرئيسية</a></div></div>';
    return;
  }
  if(videoSource(post)&&(post.section==="video"||post.section==="lessons"||post.section==="lectures")){location.replace("watch.html?id="+encodeURIComponent(post.id));return;}
  if(post.section==="articles"||post.section==="people"){location.replace("articles.html?article="+encodeURIComponent(post.id));return;}
  watchState.post=post;watchState.liked=false;
  document.title=post.title+" | موقع د. صلاح زعرب";updatePostSeo(post);
  var secPage=SECTION_PAGES[post.section]||"index.html";
  var back=document.getElementById("postBack");
  if(back){back.href=secPage;back.innerHTML='<span aria-hidden="true">→</span> العودة إلى '+esc(sectionName(post.section));}
  if(post.section==="books"){
    root.innerHTML='<article class="article-full post-full book-full"><span class="article-cat">الكتب والمؤلفات</span>'+
     '<div class="book-layout">'+bookCoverHtml(post)+'<div class="book-main"><h1>'+esc(post.title)+'</h1>'+
     (post.body?'<div class="article-full-body book-body">'+esc(post.body).replace(/\n/g,"<br>")+'</div>':"")+
     bookDownloadHtml(post)+'</div></div>'+
     '<div class="reader-interaction">'+readerInteractionHtml(post)+commentsHtml()+'</div>'+otherBooksHtml(post)+'</article>';
    bindIntroPdfs(root);bindProphetPdfs(root);
    root.querySelectorAll("[data-book-download]").forEach(function(a){
      a.addEventListener("click",function(){countBookDownload(post);});});
    bindWatch(post);loadWatchComments(post);countWatchView(post);return;
  }
  var img=articleImage(post);
  var media="";
  if(videoSource(post))media='<div class="watch-player post-player">'+playerHtml(post)+'</div>';
  else if(img)media='<figure class="article-reader-media"><button type="button" class="article-reader-imgbtn" data-lightbox="'+esc(img)+'" aria-label="عرض الصورة بحجمها الكامل"><img src="'+esc(img)+'" alt="'+esc(post.title)+'"></button></figure>';
  else media=mediaHtml(post);
  var link=post.link?'<p class="article-extra-link"><a class="btn" href="'+esc(post.link)+'" target="_blank" rel="noopener">فتح الرابط المرافق</a></p>':"";
  root.innerHTML='<article class="article-full post-full"><span class="article-cat">'+esc(post.category||sectionName(post.section))+'</span>'+
   '<h1>'+esc(post.title)+'</h1>'+media+
   (post.body?'<div class="article-full-body">'+esc(post.body).replace(/\n/g,"<br>")+'</div>':"")+link+
   '<div class="reader-interaction">'+readerInteractionHtml(post)+commentsHtml()+'</div></article>';
  root.querySelectorAll("[data-lightbox]").forEach(function(b){b.onclick=function(){openLightbox(b.getAttribute("data-lightbox"));};});
  bindWatch(post);loadWatchComments(post);countWatchView(post);
}
/* Seed the two default articles into posts once, only with an admin session,
   so their views/likes/shares/comments are real. Deduped by exact title. */
async function maybeSeedDefaults(){
  if(!sb||!remoteLoaded||seedingDefaults||seedCheckDone)return;
  var missing=DEFAULT_ARTICLES.filter(function(a){
    return !remotePosts.some(function(p){return p.title===a.title});});
  if(!missing.length){seedCheckDone=true;return;}
  seedingDefaults=true;
  try{
    var sess=await sb.auth.getSession();
    var user=sess.data&&sess.data.session?sess.data.session.user:null;
    if(!user)return;
    var prof=await fetchProfile(user);
    if(!prof||prof.role!=="admin")return;
    seedCheckDone=true;
    for(var i=0;i<missing.length;i++){
      var a=missing[i];
      if(remotePosts.some(function(p){return p.title===a.title}))continue;
      await SiteStore.insertPost({section:"articles",title:a.title,body:a.body,category:a.cat,
        author_id:user.id,created_at:"2026-12-29T09:00:00.000Z",updated_at:new Date().toISOString()});
    }
    await fetchPosts();
  }catch(e){seedCheckDone=false;}
  finally{seedingDefaults=false;}
}
/* ---------- Statistics panel ---------- */
function sectionName(key){var s=SECTIONS.filter(function(x){return x.key===key})[0];return s?s.name:key}
function postPreviewHref(p){return postHref(p);}
async function openStats(){hideCoversPanel();hideAssistAdmin();var sp0=document.getElementById("dashStatsPanel"),ds0=document.getElementById("dashSection");if(sp0&&ds0&&ds0.contains(sp0))ds0.parentNode.appendChild(sp0);
  statsOpen=true;currentSection=null;closeDrawer();
  document.getElementById("dashHome").hidden=true;
  document.getElementById("dashSection").hidden=true;
  document.getElementById("dashStatsPanel").hidden=false;
  var np3=document.getElementById("dashNewsPanel");if(np3)np3.hidden=true;newsOpen=false;
  var t=document.getElementById("dashTitle");if(t)t.textContent="الإحصائيات والتفاعل";
  buildDrawer();window.scrollTo({top:0});renderStats();

  await refreshStatsData();
  startStatsRealtime();
}
async function refreshStatsData(){
  if(sb){
    try{statsData.comments=await SiteStore.allComments();}catch(e){statsData.comments=[];}
    try{statsData.profiles=await SiteStore.profiles();}catch(e){statsData.profiles=[];}
    try{statsData.likes=await SiteStore.likes();}catch(e){statsData.likes=[];}
    try{await fetchPosts();}catch(e){}
  }
  renderStats();
}
function queueStatsRefresh(){
  if(statsRefreshQueued||!statsOpen)return;statsRefreshQueued=true;
  setTimeout(async function(){statsRefreshQueued=false;if(statsOpen)await refreshStatsData();},800);
}
function startStatsRealtime(){
  var status=document.getElementById("statsLiveStatus");
  if(!sb){if(status)status.textContent="تعذّر الاتصال بقاعدة البيانات";return;}
  if(status)status.textContent="متصل — تتحدث الإحصائيات لحظيًا من العدادات الحالية";
  if(!statsChannel){
    try{
      statsChannel=sb.channel("admin-live-stats")
       .on("postgres_changes",{event:"*",schema:"public",table:"posts"},queueStatsRefresh)
       .on("postgres_changes",{event:"*",schema:"public",table:"comments"},queueStatsRefresh)
       .on("postgres_changes",{event:"*",schema:"public",table:"post_likes"},queueStatsRefresh)
       .subscribe(function(st){
         var el=document.getElementById("statsLiveStatus");
         if(el&&st==="SUBSCRIBED")el.textContent="متصل — تتحدث الإحصائيات لحظيًا من العدادات الحالية";
       });
    }catch(e){}
  }
  if(statsTimer)clearInterval(statsTimer);
  statsTimer=setInterval(function(){if(statsOpen)refreshStatsData();},10000);
}
function commentCounts(){var c={};(statsData.comments||[]).forEach(function(x){var id=x.post_id||x.postId;c[id]=(c[id]||0)+1});return c}
function likeCounts(){
 var c={};(statsData.likes||[]).forEach(function(l){var id=l.post_id||l.postId;if(id)c[id]=(c[id]||0)+1});return c;
}
function postLikes(p,lc){
 return (statsData.likes&&statsData.likes.length)?(lc[p.id]||0):(p.likes||0);
}
function renderStats(){
  var all=activePosts(),cc=commentCounts(),lc=likeCounts();
  var counter=all.filter(function(p){return p.section==="contact"})[0]||null;
  var posts=all.filter(function(p){return p.section!=="section-covers"&&(!counter||p.id!==counter.id)});
  var totals={views:0,likes:0,shares:0};
  posts.forEach(function(p){totals.views+=p.views||0;totals.likes+=postLikes(p,lc);totals.shares+=p.shares||0});
  var today=new Date().toDateString();
  var likesToday=(statsData.likes||[]).filter(function(l){return l.created_at&&new Date(l.created_at).toDateString()===today}).length;
  var commentsToday=(statsData.comments||[]).filter(function(c){return c.created_at&&new Date(c.created_at).toDateString()===today}).length;
  var live=document.getElementById("liveKpis");
  if(live)live.innerHTML=
    [["زيارات الموقع (أول ضغطة بالجلسة)",counter?(counter.views||0):0],
     ["المتواجدون الآن",szOnlineCount,"liveOnline"],
     ["إجمالي مشاهدات المحتوى",totals.views],
     ["إجمالي الإعجابات",totals.likes],
     ["إعجابات اليوم",likesToday],
     ["إجمالي التعليقات",(statsData.comments||[]).length],
     ["تعليقات اليوم",commentsToday]]
    .map(function(k){return '<div class="stat live-stat"><b'+(k[2]?' id="'+k[2]+'"':"")+'>'+fmtNum(k[1])+'</b><span>'+k[0]+'</span></div>'}).join("");
  var kpis=document.getElementById("statsKpis");
  if(kpis)kpis.innerHTML=
    [["إجمالي المشاهدات",totals.views,'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'],
     ["إجمالي الإعجابات",totals.likes,'<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>'],
     ["إجمالي المشاركات",totals.shares,'<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="5.5" r="2.5"/><circle cx="17" cy="18.5" r="2.5"/><path d="M8.2 10.8l6.6-4M8.2 13.2l6.6 4"/>'],
     ["إجمالي التعليقات",(statsData.comments||[]).length,'<path d="M4 5h16v11H9l-5 4z"/>'],
     ["المستخدمون المسجّلون",(statsData.profiles||[]).length,'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5a3.5 3.5 0 0 1 0 6.6M18.5 15.4c1.6.7 2.7 2.2 3 4.6"/>']]
    .map(function(k){return '<div class="stat"><span class="sicon">'+ico(k[2])+'</span><b>'+fmtNum(k[1])+'</b><span>'+k[0]+'</span></div>'}).join("");
  var q=((document.getElementById("statsSearch")||{}).value||"").trim();
  var filter=(document.getElementById("statsFilter")||{}).value||"all";
  var sort=(document.getElementById("statsSort")||{}).value||"views";
  var rows=posts.filter(function(p){
    if(q&&String(p.title).indexOf(q)<0)return false;
    if(filter==="video")return p.section==="video";
    if(filter==="articles")return p.section!=="video";
    return true;});
  rows.sort(function(a,b){
    if(sort==="likes")return postLikes(b,lc)-postLikes(a,lc);
    if(sort==="comments")return (cc[b.id]||0)-(cc[a.id]||0);
    if(sort==="newest")return String(b.createdAt||"").localeCompare(String(a.createdAt||""));
    return (b.views||0)-(a.views||0);});
  var tb=document.getElementById("statsRows");
  if(tb)tb.innerHTML=rows.length?rows.map(function(p){
    var thumb=postThumb(p);
    return '<tr><td><span class="stats-post">'+(thumb?'<img src="'+esc(thumb)+'" alt="" loading="lazy">':'<span class="stats-thumb-decor">'+ico('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>')+'</span>')+
     '<b>'+esc(p.title)+'</b></span></td><td>'+esc(sectionName(p.section))+'</td><td>'+esc(p.date)+'</td>'+
     '<td>'+fmtNum(p.views)+'</td><td>'+fmtNum(postLikes(p,lc))+'</td><td>'+fmtNum(p.shares)+'</td><td>'+fmtNum(cc[p.id]||0)+'</td>'+
     '<td><span class="stats-actions"><a class="edit-btn" href="'+esc(postPreviewHref(p))+'" target="_blank" rel="noopener">معاينة</a>'+
     '<button type="button" class="edit-btn" data-manage-comments="'+esc(p.id)+'">إدارة التعليقات</button></span></td></tr>';
  }).join(""):'<tr><td colspan="8">لا توجد منشورات مطابقة.</td></tr>';
  if(tb)tb.querySelectorAll("[data-manage-comments]").forEach(function(b){
    b.onclick=function(){renderStatsComments(b.getAttribute("data-manage-comments"))};});
  var uc={},ul={};
  (statsData.comments||[]).forEach(function(c){var u=c.user_id||c.author_id;if(u)uc[u]=(uc[u]||0)+1});
  (statsData.likes||[]).forEach(function(l){var u=l.user_id||l.author_id;if(u)ul[u]=(ul[u]||0)+1});
  var ub=document.getElementById("statsUsers");
  if(ub)ub.innerHTML=(statsData.profiles||[]).length?statsData.profiles.map(function(u){
    return '<tr><td><b>'+esc(u.full_name||"—")+'</b></td><td dir="ltr">'+esc(u.email||"")+'</td><td>'+
     esc(u.created_at?arabicDate(u.created_at):"")+'</td><td>'+fmtNum(uc[u.id]||0)+'</td><td>'+fmtNum(ul[u.id]||0)+'</td></tr>';
  }).join(""):'<tr><td colspan="5">لا تظهر حسابات مسجّلة، أو لا تسمح الصلاحيات بعرضها.</td></tr>';
}
function renderStatsComments(postId){
  var box=document.getElementById("statsComments");if(!box)return;
  var post=activePosts().filter(function(p){return String(p.id)===String(postId)})[0];
  var list=(statsData.comments||[]).map(normalizeComment).filter(function(c){return String(c.postId)===String(postId)});
  box.innerHTML='<h3 class="dash-title">تعليقات: '+esc(post?post.title:"")+'</h3>'+
   (list.length?list.map(function(c){
     return '<article class="comment-card"><span class="comment-avatar">'+esc((c.name||"ز").charAt(0))+'</span>'+
      '<div><div class="comment-head"><b>'+esc(c.name)+'</b><small>'+esc(c.createdAt?arabicDate(c.createdAt):"")+'</small></div>'+
      '<p>'+esc(c.body).replace(/\n/g,"<br>")+'</p>'+
      '<button type="button" class="del-btn" data-del-comment="'+esc(c.id)+'">حذف التعليق</button></div></article>';
   }).join(""):'<p class="watch-empty-side">لا توجد تعليقات على هذا المنشور.</p>');
  box.querySelectorAll("[data-del-comment]").forEach(function(b){
    b.onclick=async function(){
      if(!confirm("هل تريد حذف هذا التعليق؟"))return;
      try{await SiteStore.deleteComment(b.getAttribute("data-del-comment"));
        statsData.comments=statsData.comments.filter(function(c){return String(c.id)!==String(b.getAttribute("data-del-comment"))});
        renderStats();renderStatsComments(postId);
      }catch(e){alert(arabicError(e,"تعذّر حذف التعليق، حاول مرة أخرى."));}
    };});
  box.scrollIntoView({behavior:"smooth"});
}

/* ---------- News ticker (جديد اليوم) ---------- */
var newsOpen=false,newsItems=[],newsEditingId=null;
var NEWS_DEFAULT={text:"مرحبًا بكم في الموقع الرسمي للدكتور صلاح محروس سعيد زعرب — تصفحوا أحدث المؤلفات والمقالات",link_url:"articles.html",badge:"جديد اليوم"};
function newsMediaHtml(it){
  var url=it.media_url||"",type=it.media_type||"";
  if(!url)return "";
  var yid=ytId(url);
  if(type==="youtube"||yid)return '<div class="news-media"><iframe src="https://www.youtube-nocookie.com/embed/'+esc(yid)+'?rel=0&modestbranding=1" title="فيديو المستجدّ" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe></div>';
  if(type==="video"||/\.(mp4|webm|mov)(\?|$)/i.test(url))return '<div class="news-media"><video src="'+esc(url)+'" controls preload="metadata" playsinline></video></div>';
  return '<div class="news-media"><img src="'+esc(url)+'" alt="صورة المستجدّ" loading="lazy"></div>';
}
var visualEventsState={raf:0,offset:0,paused:false,dragging:false,last:0,bound:false};
function visualEventMedia(it){
  var url=it.media_url||"",type=it.media_type||"",yid=ytId(url);
  if(type==="video"||/\.(mp4|webm|mov)(\?|#|$)/i.test(url))return '<video src="'+esc(url)+'" autoplay muted loop playsinline preload="metadata"></video><span class="visual-event-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>';
  if(yid)return '<img src="https://img.youtube.com/vi/'+esc(yid)+'/hqdefault.jpg" alt="" loading="lazy" decoding="async"><span class="visual-event-play" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>';
  var src=url||it.image_url||sectionPhoto("news");
  return '<img src="'+esc(src)+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'https://images.unsplash.com/photo-1512632578888-169bbbc64f33?auto=format&fit=crop&w=800&q=70\'">';
}
function bindVisualEvents(box){
  var viewport=box.querySelector("[data-events-viewport]"),track=box.querySelector("[data-events-track]");if(!viewport||!track)return;
  cancelAnimationFrame(visualEventsState.raf);visualEventsState.offset=0;visualEventsState.last=0;
  var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  function half(){return Math.max(1,track.scrollWidth/2)}
  function draw(){var h=half();visualEventsState.offset=((visualEventsState.offset%h)+h)%h;track.style.transform="translate3d("+(-visualEventsState.offset)+"px,0,0)"}
  function step(ts){if(!visualEventsState.last)visualEventsState.last=ts;var dt=Math.min(50,ts-visualEventsState.last);visualEventsState.last=ts;
    if(!visualEventsState.paused&&!visualEventsState.dragging&&!reduced)visualEventsState.offset+=dt*0.045;draw();visualEventsState.raf=requestAnimationFrame(step)}
  visualEventsState.raf=requestAnimationFrame(step);
  if(visualEventsState.bound)return;visualEventsState.bound=true;
  var resumeTimer=0,startX=0,startOffset=0,moved=false;
  function pause(ms){visualEventsState.paused=true;clearTimeout(resumeTimer);if(ms)resumeTimer=setTimeout(function(){visualEventsState.paused=false},ms)}
  box.addEventListener("mouseenter",function(){pause(0)});box.addEventListener("mouseleave",function(){visualEventsState.paused=false});
  box.addEventListener("focusin",function(){pause(0)});box.addEventListener("focusout",function(){pause(1200)});
  viewport.addEventListener("pointerdown",function(e){visualEventsState.dragging=true;moved=false;startX=e.clientX;startOffset=visualEventsState.offset;pause(0);viewport.setPointerCapture&&viewport.setPointerCapture(e.pointerId)});
  viewport.addEventListener("pointermove",function(e){if(!visualEventsState.dragging)return;var dx=e.clientX-startX;if(Math.abs(dx)>6)moved=true;visualEventsState.offset=startOffset-dx});
  function endDrag(){visualEventsState.dragging=false;pause(2500);setTimeout(function(){moved=false},80)}
  viewport.addEventListener("pointerup",endDrag);viewport.addEventListener("pointercancel",endDrag);
  viewport.addEventListener("click",function(e){if(moved){e.preventDefault();e.stopPropagation()}},true);
  var prev=box.querySelector("[data-events-prev]"),next=box.querySelector("[data-events-next]");
  if(prev)prev.onclick=function(){visualEventsState.offset-=320;pause(2500)};
  if(next)next.onclick=function(){visualEventsState.offset+=320;pause(2500)};
}
async function renderNewsTicker(){
  var box=document.querySelector("[data-news-ticker]");if(!box)return;
  var items=[];
  if(sb){try{items=await SiteStore.listNews(true)}catch(e){}}
  var latest=activePosts().filter(function(p){return p.section!=="section-covers"}).slice(0,8).map(function(p){
    var directVideo=/^video\//.test(p.fileType||"")||/\.(mp4|webm|mov)(\?|#|$)/i.test(p.fileUrl||"");
    return{text:p.title,link_url:postHref(p),badge:p.category||sectionName(p.section),
      media_url:directVideo?p.fileUrl:(p.video||""),media_type:directVideo?"video":"",
      image_url:postThumb(p)||sectionPhoto(SECTION_COVER_PAGES[p.section]||"news")};});
  var seen={},merged=[];
  items.concat(latest).forEach(function(it){var k=String(it.text||"").replace(/\s+/g," ").trim();if(it.text&&!seen[k]){seen[k]=1;merged.push(it)}});
  var fallbacks=[{text:"تصفح الكتب والمؤلفات التسعة عشر",link_url:"books.html",badge:"المؤلفات",image_url:sectionPhoto("books")},
   {text:"أحدث المقالات والكتابات العلمية",link_url:"articles.html",badge:"المقالات",image_url:sectionPhoto("articles")},
   {text:"الدروس والسلاسل العلمية المصوّرة",link_url:"lessons.html",badge:"الدروس",image_url:sectionPhoto("lessons")}];
  for(var fi=0;merged.length<3&&fi<fallbacks.length;fi++){if(!seen[fallbacks[fi].text]){seen[fallbacks[fi].text]=1;merged.push(fallbacks[fi])}}
  merged=merged.slice(0,10);
  var track=box.querySelector("[data-events-track]");
  function card(it,hidden){
    var inner=visualEventMedia(it)+'<span class="visual-event-shade"></span><span class="visual-event-copy"><small>'+esc(it.badge||"حدث")+'</small><b>'+esc(it.text||"")+'</b></span>';
    return it.link_url?'<a class="visual-event-card" dir="rtl" href="'+esc(it.link_url)+'"'+(hidden?' tabindex="-1" aria-hidden="true"':"")+'>'+inner+'</a>'
      :'<span class="visual-event-card" dir="rtl"'+(hidden?' aria-hidden="true"':"")+'>'+inner+'</span>';
  }
  if(track){var group=merged.map(function(it){return card(it,false)}).join("");
    track.innerHTML='<div class="visual-events-group">'+group+'</div><div class="visual-events-group" aria-hidden="true">'+merged.map(function(it){return card(it,true)}).join("")+'</div>';
    bindVisualEvents(box);}
}
async function refreshNewsBadge(){
  var el=document.getElementById("newsActiveCount");if(!el||!sb)return;
  try{var rows=await SiteStore.listNews(true);
    el.textContent=fmtNum(rows.length);el.hidden=!rows.length;
  }catch(e){el.hidden=true;}
}
async function openNews(){
  newsOpen=true;statsOpen=false;currentSection=null;closeDrawer();
  document.getElementById("dashHome").hidden=true;
  document.getElementById("dashSection").hidden=true;
  var sp=document.getElementById("dashStatsPanel");if(sp)sp.hidden=true;
  var np=document.getElementById("dashNewsPanel");if(np)np.hidden=false;hideCoversPanel();
  var t=document.getElementById("dashTitle");if(t)t.textContent="أحداث ومستجدات الموقع (الشريط المتحرك)";
  buildDrawer();window.scrollTo({top:0});
  await loadNewsAdmin();
}
async function loadNewsAdmin(){
  var list=document.getElementById("newsList");if(!list)return;
  if(!sb){list.innerHTML='<p class="watch-empty-side">تعذّر الاتصال بقاعدة البيانات.</p>';return;}
  try{newsItems=await SiteStore.listNews(false);}catch(e){
    list.innerHTML='<p class="watch-empty-side">'+esc(arabicError(e,"تعذّر تحميل المستجدات، حاول مرة أخرى."))+'</p>';return;}
  renderNewsAdmin();refreshNewsBadge();
}
function renderNewsAdmin(){
  var list=document.getElementById("newsList");if(!list)return;
  list.innerHTML=newsItems.length?newsItems.map(function(n){
    return '<div class="post news-admin-item"><div class="post-badges"><span class="news-badge-chip">'+esc(n.badge||"جديد اليوم")+'</span>'+
     '<span>'+(n.active?"مفعّل ويظهر في الشريط":"مخفي")+'</span>'+
     (n.created_at?'<span>'+esc(arabicDate(n.created_at))+'</span>':"")+'</div>'+
     (n.media_url?'<div class="news-admin-thumb">'+newsMediaHtml(n)+'</div>':"")+'<p>'+esc(n.text||"")+'</p>'+
     (n.link_url?'<p><a class="btn" href="'+esc(n.link_url)+'" target="_blank" rel="noopener">فتح الرابط</a></p>':"")+
     '<div class="post-actions">'+
     '<button class="edit-btn" type="button" data-news-toggle="'+esc(n.id)+'">'+(n.active?"إخفاء":"تفعيل")+'</button>'+
     '<button class="edit-btn" type="button" data-news-edit="'+esc(n.id)+'">تعديل</button>'+
     '<button class="del-btn" type="button" data-news-del="'+esc(n.id)+'">حذف</button></div></div>';
  }).join(""):'<div class="empty"><p>لا توجد مستجدات بعد، أضف أول مستجدّ من النموذج أعلاه.</p></div>';
  list.querySelectorAll("[data-news-toggle]").forEach(function(b){b.onclick=async function(){
    var n=newsItems.filter(function(x){return String(x.id)===b.getAttribute("data-news-toggle")})[0];if(!n)return;
    b.disabled=true;
    try{await SiteStore.updateNews(n.id,{active:!n.active});await loadNewsAdmin();}
    catch(e){newsAdminError(e);}finally{b.disabled=false;}
  };});
  list.querySelectorAll("[data-news-edit]").forEach(function(b){b.onclick=function(){
    var n=newsItems.filter(function(x){return String(x.id)===b.getAttribute("data-news-edit")})[0];if(!n)return;
    newsEditingId=n.id;
    document.getElementById("newsText").value=n.text||"";
    document.getElementById("newsLink").value=n.link_url||"";
    document.getElementById("newsBadge").value=n.badge||"جديد اليوم";
    var mu=document.getElementById("newsMediaUrl");if(mu)mu.value=n.media_url||"";
    previewNewsMedia();
    document.getElementById("newsFormTitle").textContent="تعديل المستجدّ";
    document.querySelector("#newsPublishBtn span").textContent="حفظ التعديل";
    document.getElementById("newsCancelEdit").hidden=false;
    document.getElementById("newsForm").scrollIntoView({behavior:"smooth"});
    document.getElementById("newsText").focus();
  };});
  list.querySelectorAll("[data-news-del]").forEach(function(b){b.onclick=async function(){
    if(!confirm("هل تريد حذف هذا المستجدّ من الشريط؟"))return;
    b.disabled=true;
    try{await SiteStore.deleteNews(b.getAttribute("data-news-del"));
      if(String(newsEditingId)===b.getAttribute("data-news-del"))resetNewsForm();
      await loadNewsAdmin();
    }catch(e){newsAdminError(e);}finally{b.disabled=false;}
  };});
}
function newsAdminError(e){
  var err=document.getElementById("newsErr");
  if(err)err.textContent=arabicError(e,"تعذّر تنفيذ الإجراء، حاول مرة أخرى.");
}
function resetNewsForm(){
  newsEditingId=null;
  var f=document.getElementById("newsForm");if(f)f.reset();
  var t=document.getElementById("newsFormTitle");if(t)t.textContent="إضافة مستجدّ جديد";
  var sp=document.querySelector("#newsPublishBtn span");if(sp)sp.textContent="نشر في الشريط الآن";
  var c=document.getElementById("newsCancelEdit");if(c)c.hidden=true;
  var pv=document.getElementById("newsMediaPreview");if(pv){pv.innerHTML="";pv.hidden=true;}
}
function newsMediaType(url,file){
  if(file)return file.type.indexOf("video/")===0?"video":"image";
  if(ytId(url))return "youtube";
  if(/\.(mp4|webm|mov)(\?|$)/i.test(url))return "video";
  return url?"image":"";
}
function previewNewsMedia(){
  var pv=document.getElementById("newsMediaPreview");if(!pv)return;
  var f=document.getElementById("newsMediaFile"),url=(document.getElementById("newsMediaUrl")||{}).value||"";
  url=url.trim();
  if(f&&f.files&&f.files[0]){var file=f.files[0];var obj=URL.createObjectURL(file);
    pv.innerHTML=newsMediaHtml({media_url:obj,media_type:newsMediaType("",file)});pv.hidden=false;return;}
  if(url){pv.innerHTML=newsMediaHtml({media_url:url,media_type:newsMediaType(url,null)});pv.hidden=false;}
  else{pv.innerHTML="";pv.hidden=true;}
}
function bindNewsAdmin(){
  var btn=document.getElementById("dashNewsBtn");if(btn)btn.onclick=openNews;
  var cancel=document.getElementById("newsCancelEdit");
  if(cancel)cancel.onclick=resetNewsForm;
  var form=document.getElementById("newsForm");if(!form)return;
  ["newsMediaFile","newsMediaUrl"].forEach(function(id){var el=document.getElementById(id);if(el)el.addEventListener("input",previewNewsMedia);});
  form.addEventListener("submit",async function(e){
    e.preventDefault();
    var text=document.getElementById("newsText").value.trim();
    var link=document.getElementById("newsLink").value.trim();
    var badge=document.getElementById("newsBadge").value;
    var err=document.getElementById("newsErr"),ok=document.getElementById("newsOk");
    err.textContent="";ok.textContent="";
    if(!text){err.textContent="أدخل نص الخبر أو الإعلان.";return;}
    if(!sb){err.textContent="تعذّر الاتصال بقاعدة البيانات.";return;}
    var mediaUrl=(document.getElementById("newsMediaUrl").value||"").trim();
    var mediaFileEl=document.getElementById("newsMediaFile");
    var mediaFile=mediaFileEl&&mediaFileEl.files?mediaFileEl.files[0]:null;
    if(mediaFile&&mediaFile.size>20*1024*1024){err.textContent="حجم الصورة أو الفيديو أكبر من 20 ميغابايت، اختر ملفًا أصغر.";return;}
    var submit=document.getElementById("newsPublishBtn");submit.disabled=true;
    try{
      var mediaType=newsMediaType(mediaUrl,mediaFile);
      if(mediaFile){mediaUrl=await SiteStore.upload(mediaFile,"news");}
      var payload={text:text,link_url:link,badge:badge,media_url:mediaUrl,media_type:mediaType};
      if(newsEditingId)await SiteStore.updateNews(newsEditingId,payload);
      else{payload.active=true;await SiteStore.insertNews(payload);}
      resetNewsForm();await loadNewsAdmin();
      ok.textContent="تم النشر في الشريط، ويظهر الآن في الصفحة الرئيسية.";
    }catch(ex){err.textContent=arabicError(ex,"تعذّر نشر المستجدّ، حاول مرة أخرى.");}
    finally{submit.disabled=false;}
  });
  refreshNewsBadge();
}

/* ---------- Section covers (dashboard-managed) ---------- */
var coversOpen=false;
var SECTION_COVER_PAGES={bio:"bio",lectures:"lectures",sermons:"sermons",lessons:"lessons",articles:"articles",books:"books",fatwas:"fatwas",audio:"audio",video:"video",news:"news",photos:"photos",faq:"faq"};
function sectionCoverPosts(){return activePosts().filter(function(p){return p.section==="section-covers"})}
function applySectionCovers(){
  var map={};sectionCoverPosts().forEach(function(p){var src=p.thumbnail||articleImage(p);if(p.category&&src)map[p.category]=src});
  document.querySelectorAll("#sections .tile").forEach(function(tile){
    var page=(tile.getAttribute("href")||"").replace(".html",""),key=SECTION_COVER_PAGES[page],cover=tile.querySelector(".tile-cover");
    if(!key||!cover)return;tile.setAttribute("data-section-key",key);
    var old=cover.querySelector(".tile-cover-img");if(old)old.remove();
    if(map[key]){var img=document.createElement("img");img.className="tile-cover-img";img.src=map[key];img.alt="";img.loading="lazy";img.onerror=function(){img.remove()};cover.insertBefore(img,cover.firstChild)}
  });
}
function hideCoversPanel(){var cp=document.getElementById("dashCoversPanel");if(cp)cp.hidden=true;coversOpen=false;var b=document.getElementById("dashCoversBtn");if(b)b.classList.remove("active")}
async function openCovers(){
  coversOpen=true;newsOpen=false;statsOpen=false;currentSection=null;closeDrawer();
  document.getElementById("dashHome").hidden=true;document.getElementById("dashSection").hidden=true;
  var sp=document.getElementById("dashStatsPanel");if(sp)sp.hidden=true;
  var np=document.getElementById("dashNewsPanel");if(np)np.hidden=true;
  var cp=document.getElementById("dashCoversPanel");if(cp)cp.hidden=false;
  var t=document.getElementById("dashTitle");if(t)t.textContent="إدارة وتغيير صور الأقسام";
  var b=document.getElementById("dashCoversBtn");if(b)b.classList.add("active");
  buildDrawer();window.scrollTo({top:0});renderSectionCoversAdmin();
}
function renderSectionCoversAdmin(){
  var box=document.getElementById("sectionCoversAdmin");if(!box)return;
  var map={};sectionCoverPosts().forEach(function(p){map[p.category]=p});
  var keys=Object.keys(SECTION_COVER_PAGES);
  box.innerHTML=keys.map(function(key){
    var sec=SECTIONS.filter(function(x){return x.key===key})[0]||{name:key,icon:""},post=map[key],src=post?(post.thumbnail||articleImage(post)):"";
    return '<div class="section-cover-admin-card"><div class="section-cover-admin-preview"><img src="'+esc(src||sectionPhoto(key))+'" alt="">'+'</div><h3>'+esc(sec.name)+'</h3><label class="btn section-cover-upload">'+(src?"استبدال الصورة":"رفع صورة القسم")+'<input type="file" accept="image/*" data-cover-file="'+key+'" hidden></label>'+(post?'<button type="button" class="del-btn" data-cover-delete="'+esc(post.id)+'">حذف الصورة والعودة للاحتياطية</button>':"")+'</div>';
  }).join("");
  box.querySelectorAll("[data-cover-file]").forEach(function(input){input.addEventListener("change",async function(){
    var file=input.files&&input.files[0],key=input.getAttribute("data-cover-file");if(!file)return;
    var err=document.getElementById("coversErr"),ok=document.getElementById("coversOk");err.textContent="";ok.textContent="";
    if(file.size>20*1024*1024){err.textContent="حجم الصورة أكبر من 20 ميغابايت، اختر صورة أصغر.";return}
    input.disabled=true;
    try{
      var url=await SiteStore.upload(file,"section-covers"),existing=map[key];
      if(existing)await SiteStore.updatePost(existing.id,{thumbnail_url:url,file_url:url,file_name:file.name,file_type:file.type});
      else await SiteStore.insertPost({section:"section-covers",category:key,title:"صورة قسم "+key,body:"",thumbnail_url:url,file_url:url,file_name:file.name,file_type:file.type});
      await fetchPosts();renderSectionCoversAdmin();ok.textContent="تم حفظ صورة القسم وتظهر الآن في الصفحة الرئيسية.";
    }catch(e){err.textContent=arabicError(e,"تعذّر حفظ صورة القسم، حاول مرة أخرى.")}
    finally{input.disabled=false}
  })});
  box.querySelectorAll("[data-cover-delete]").forEach(function(btn){btn.onclick=async function(){
    if(!confirm("هل تريد حذف صورة هذا القسم والعودة إلى الصورة الاحتياطية؟"))return;
    btn.disabled=true;try{await SiteStore.deletePost(btn.getAttribute("data-cover-delete"));await fetchPosts();renderSectionCoversAdmin();document.getElementById("coversOk").textContent="تم حذف الصورة والعودة إلى الصورة الاحتياطية."}
    catch(e){document.getElementById("coversErr").textContent=arabicError(e,"تعذّر حذف صورة القسم.")}finally{btn.disabled=false}
  }});
}
document.addEventListener("DOMContentLoaded",function(){
  renderWatch();renderPostReader();renderNewsTicker();bindNewsAdmin();applySectionCovers();var cb=document.getElementById("dashCoversBtn");if(cb)cb.onclick=openCovers;
  var sbBtn=document.getElementById("dashStatsBtn");
  if(sbBtn)sbBtn.onclick=openStats;
  var abBtn=document.getElementById("dashAssistBtn");if(abBtn)abBtn.onclick=openAssistAdmin;
  var af=document.getElementById("assistForm");if(af)af.addEventListener("submit",saveAssistAdmin);
  ["statsSearch","statsFilter","statsSort"].forEach(function(id){
    var el=document.getElementById(id);if(el)el.addEventListener("input",renderStats);});
  var thumbInput=document.getElementById("pThumb"),videoInput=document.getElementById("pVideo");
  function previewThumb(){
    var pv=document.getElementById("thumbPreview");if(!pv)return;
    var f=thumbInput&&thumbInput.files&&thumbInput.files[0];
    if(f){pv.hidden=false;pv.innerHTML='<img src="'+URL.createObjectURL(f)+'" alt="">'+esc(f.name);return;}
    var auto=ytThumb(videoInput?videoInput.value:"");
    if(auto){pv.hidden=false;pv.innerHTML='<img src="'+esc(auto)+'" alt="">صورة واجهة تلقائية من يوتيوب';}
    else clearThumbPreview();
  }
  if(thumbInput)thumbInput.addEventListener("change",previewThumb);
  if(videoInput)videoInput.addEventListener("input",function(){
    if(currentSection&&currentSection.key==="video")previewThumb();});
});


window.__szVideoMeta=function(v){try{if(v.videoHeight>v.videoWidth){var w=v.closest(".watch-player");if(w)w.classList.add("vertical");}}catch(e){}};
document.addEventListener("click",function(e){
  var sm=document.getElementById("shareModal");if(!sm||sm.hidden)return;
  if(e.target===sm||e.target.closest("#shareModalClose"))sm.hidden=true;
});
/* ---------- Floating smart assistant (local, SiteStore-backed) ---------- */
var SZ_BOOKS=["الكافية في إتقان سورة الفاتحة","الوصايا التسع في سورة الحجرات","يوميات نازح","رسائل من آيات القرآن","فإنك بأعيننا","رسائل إلى المشتاقين","برنامج تصحيح مفاهيم","نفي الولاء وفضح البلاء","القاعدة القرآنية","تحفة الفرقان","أسرار التواصل وقوة الاتصال","الاحتجاج السلمي ومشروعيته في الفقه الإسلامي","سورة يوسف عليه السلام من الكيد إلى المجد","الكون كله يسبح بحمد الله","ابدأ من الصفر واهتم ببناء نفسك","وجدت نفسي","ماذا لو كانت هذه آخر صلاة لك","ملاحم غزة ونهاية إسرائيل","مقبرة القرارات الصغيرة"];
function szNorm(s){return String(s||"").replace(/[\u064B-\u065F\u0670]/g,"").replace(/[إأآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").toLowerCase().trim()}
var SZ_ASSIST_DEFAULT={greeting:"السلام عليكم ورحمة الله وبركاته، أهلًا بكم. أنا مساعد الموقع، أرشدكم إلى محتوى الدكتور صلاح زعرب المنشور هنا.",booksText:"للدكتور صلاح زعرب تسعة عشر مؤلفًا (19 كتابًا).",chips:[["الكتب التسعة عشر","أين أجد كتب الدكتور؟"],["البرامج","ما برامج الدكتور؟"],["الفتاوى","أريد الفتاوى"],["واتساب","كيف أتواصل عبر واتساب؟"]],extra:""};
function szAssistSettings(){try{var sp=(remoteLoaded?remotePosts:[]).filter(function(p){return p.section==="assistant-settings"})[0];if(sp&&sp.body){var j=JSON.parse(sp.body);return Object.assign({},SZ_ASSIST_DEFAULT,j)}}catch(e){}return SZ_ASSIST_DEFAULT}
function szLogUnanswered(q){try{var k="sz_assist_unanswered_v1",a=JSON.parse(localStorage.getItem(k)||"[]");a.unshift({q:String(q).slice(0,300),at:new Date().toISOString()});localStorage.setItem(k,JSON.stringify(a.slice(0,100)))}catch(e){}}
function szAssistantAnswer(q){
  var n=szNorm(q),posts=activePosts().filter(function(p){return p.section!=="section-covers"}),S=szAssistSettings();
  function btn(href,label,wa){return '<a class="sz-assist-btn'+(wa?' wa':'')+'" href="'+href+'"'+(wa?' target="_blank" rel="noopener"':'')+'>'+label+'</a>'}
  function actions(x){return '<span class="sz-assist-actions">'+x+'</span>'}
  function links(list){return list.slice(0,5).map(function(p){return '<a class="sz-assist-link" href="'+esc(postHref(p))+'">'+esc(p.title)+'</a>'}).join("")}
  function byTitle(words,secs){return posts.filter(function(p){return (!secs||secs.indexOf(p.section)>-1)&&words.some(function(w){return szNorm(p.title).indexOf(szNorm(w))>-1})})}
  function find(sec){var words=n.split(/\s+/).filter(function(w){return w.length>2});return posts.filter(function(p){return (!sec||p.section===sec)&&words.some(function(w){return szNorm(p.title).indexOf(w)>-1})})}
  var book=SZ_BOOKS.filter(function(b){return szNorm(b).split(/\s+/).some(function(w){return w.length>3&&n.indexOf(w)>-1})})[0];
  if(/دعوه|دعوة|ندوه|دوره تدريبيه|استضافه|محاضره عندنا|يلقي محاضره/.test(n))
    return 'لدعوات المحاضرات والندوات والدورات، أرسلوا من صفحة اتصل بنا: اسم الجهة، والموضوع المقترح، والموعد والمكان، ووسيلة التواصل.'+actions(btn("contact.html","اتصل بنا")+btn("https://wa.me/972599624258","واتساب مباشر",1));
  if(/واتس|تواصل|اتصال|رقم|هاتف/.test(n))
    return 'يمكنكم التواصل عبر واتساب مباشرة، أو من صفحة اتصل بنا.'+actions(btn("https://wa.me/972599624258","واتساب مباشر",1)+btn("contact.html","اتصل بنا"));
  if(/كتاب|كتب|مؤلف|تحميل/.test(n)||book){
    var bp=posts.filter(function(p){return p.section==="books"&&(p.link||/\.pdf/i.test(p.fileUrl||""))});
    var dl=bp.slice(0,5).map(function(p){return '<a class="sz-assist-link" href="'+esc(p.link||p.fileUrl)+'" target="_blank" rel="noopener">تحميل: '+esc(p.title.replace(/^كتاب\s*/,"").replace(/\s*—.*$/,""))+'</a>'}).join("");
    return (book?'كتاب «'+esc(book)+'» من مؤلفات الدكتور صلاح زعرب. ':'')+esc(S.booksText)+' تجدونها في صفحة الكتب والمؤلفات، وروابط التحميل المتاحة هناك.'+dl+actions(btn("books.html","صفحة الكتب (19)"));}
  if(/فتو|حكم|يجوز|حلال|حرام|صلاه|صيام|زكاه/.test(n)){
    var fp=byTitle(["فتاوى شرعية"],["lessons","fatwas"]);var match=find("fatwas").concat(find("lessons").filter(function(p){return /فتاوى شرعية/.test(p.title)}));
    if(match.length)return 'وجدت إجابات منشورة قريبة من سؤالكم في قسم الفتاوى وحلقات «فتاوى شرعية»:'+links(match)+actions(btn("fatwas.html","قسم الفتاوى")+btn("lessons.html","الدروس والسلاسل"));
    return 'أنا مساعد الموقع ولا أُصدر فتوى جديدة باسم الدكتور. راجعوا قسم الفتاوى وحلقات «فتاوى شرعية»، وإن لم تجدوا إجابة منشورة فأرسلوا سؤالكم مع بيان الظروف من صفحة اتصل بنا.'+links(fp)+actions(btn("fatwas.html","قسم الفتاوى")+btn("contact.html","إرسال سؤال"));}
  if(/برنامج|برامج|ايه في دقيقه|اذكار|ابدأ من الصفر|ابدا من الصفر/.test(n)){
    var progs=[["آية في دقيقة","video"],["فتاوى شرعية","lessons"],["ابدأ من الصفر واهتم ببناء نفسك","lessons"],["أذكار يومية مستجابة","lessons"]];
    var out=progs.map(function(pr){var hit=byTitle([pr[0]],[pr[1]])[0];return hit?'<a class="sz-assist-link" href="'+esc(postHref(hit))+'">'+esc(pr[0])+'</a>':''}).join("");
    return 'برامج الدكتور صلاح زعرب المنشورة: «آية في دقيقة» في المرئيات، و«فتاوى شرعية» و«ابدأ من الصفر واهتم ببناء نفسك» و«أذكار يومية مستجابة» في الدروس والسلاسل، وتُشاهد داخل الموقع.'+out+actions(btn("video.html","المرئيات")+btn("lessons.html","الدروس والسلاسل"));}
  if(/بحث|ابحاث|ارشيف علمي|رسائل علميه/.test(n)){
    var rp=byTitle(["الأبحاث العلمية","الأرشيف العلمي","بحث محكم"],["books","articles"]);
    return 'الأبحاث العلمية والأرشيف العلمي للدكتور صلاح زعرب منشورة في الموقع:'+links(rp)+actions(btn("books.html","الكتب والأبحاث")+btn("articles.html","المقالات"));}
  if(/سيره|من هو|الدكتور صلاح|الشيخ/.test(n))
    return 'الدكتور صلاح محروس سعيد زعرب إمام وخطيب بوزارة الأوقاف والشؤون الدينية، وله تسعة عشر مؤلفًا (19 كتابًا). سيرته الكاملة في صفحة السيرة الذاتية.'+actions(btn("bio.html","السيرة الذاتية")+btn("books.html","المؤلفات (19)"));
  if(/درس|دروس|سلسل|حلقه|حلقات/.test(n)){var lp=find("lessons");return 'الدروس والسلاسل في قسم الدروس، ومنها:'+links(lp.length?lp:posts.filter(function(p){return p.section==="lessons"}))+actions(btn("lessons.html","الدروس والسلاسل"));}
  if(/محاضر/.test(n)){var cp=find("lectures");return 'المحاضرات في قسم المحاضرات:'+links(cp.length?cp:posts.filter(function(p){return p.section==="lectures"}))+actions(btn("lectures.html","المحاضرات"));}
  if(/مقال|كتابات/.test(n)){var ap=find("articles");return 'المقالات والكتابات العلمية في قسم المقالات:'+links(ap.length?ap:posts.filter(function(p){return p.section==="articles"}))+actions(btn("articles.html","المقالات"));}
  if(/فيديو|مرئي|مشاهده|خطب/.test(n)){var vp=posts.filter(function(p){return videoSource(p)});return 'المواد المرئية تُشاهد داخل الموقع في قسم المرئيات:'+links(find("").filter(function(p){return videoSource(p)}).length?find("").filter(function(p){return videoSource(p)}):vp)+actions(btn("video.html","المرئيات")+btn("sermons.html","الخطب"));}
  var any=find("");
  if(any.length)return 'وجدت في الموقع ما يتصل بسؤالكم:'+links(any)+actions(btn("https://wa.me/972599624258","واتساب مباشر",1));
  szLogUnanswered(q);
  return '<span data-unanswered="1"></span>'+esc(S.greeting)+' اسألوني عن الكتب أو البرامج أو الفتاوى أو الدروس، أو تواصلوا عبر واتساب.'+(S.extra?esc(S.extra):'')+actions(btn("books.html","الكتب (19)")+btn("lessons.html","الدروس")+btn("fatwas.html","الفتاوى")+btn("https://wa.me/972599624258","واتساب",1));
}


function hideAssistAdmin(){var ap=document.getElementById("dashAssistPanel");if(ap)ap.hidden=true;var b=document.getElementById("dashAssistBtn");if(b)b.classList.remove("active")}
function openAssistAdmin(){hideCoversPanel();var sp=document.getElementById("dashStatsPanel");if(sp)sp.hidden=true;statsOpen=false;
 var h=document.getElementById("dashHome"),sec=document.getElementById("dashSection"),np=document.getElementById("dashNewsPanel"),ap=document.getElementById("dashAssistPanel");
 if(h)h.hidden=true;if(sec)sec.hidden=true;if(np)np.hidden=true;newsOpen=false;if(ap)ap.hidden=false;closeDrawer();
 var t=document.getElementById("dashTitle");if(t)t.textContent="إعدادات المساعد الذكي";
 var S=szAssistSettings();
 var g=document.getElementById("assistGreeting"),b=document.getElementById("assistBooksText"),c=document.getElementById("assistChips"),e=document.getElementById("assistExtra");
 if(g)g.value=S.greeting||"";if(b)b.value=S.booksText||"";if(e)e.value=S.extra||"";
 if(c)c.value=(S.chips||[]).map(function(x){return x[0]+" | "+(x[1]||x[0])}).join("\n");
 var u=document.getElementById("assistUnanswered");var list=[];try{list=JSON.parse(localStorage.getItem("sz_assist_unanswered_v1")||"[]")}catch(err){}
 if(u)u.innerHTML=list.length?list.map(function(x){return '<p>'+esc(x.q)+' <small>'+esc(String(x.at||"").slice(0,10))+'</small></p>'}).join(""):'<p>لا أسئلة بلا إجابة مسجلة على هذا الجهاز.</p>';
 window.scrollTo({top:0});}
async function saveAssistAdmin(ev){ev.preventDefault();var err=document.getElementById("assistErr"),ok=document.getElementById("assistOk");err.textContent="";ok.textContent="";
 var chips=document.getElementById("assistChips").value.split("\n").map(function(l){var p=l.split("|");return [p[0].trim(),(p[1]||p[0]).trim()]}).filter(function(x){return x[0]});
 var data={greeting:document.getElementById("assistGreeting").value.trim(),booksText:document.getElementById("assistBooksText").value.trim(),extra:document.getElementById("assistExtra").value.trim(),chips:chips};
 try{var existing=(remotePosts||[]).filter(function(p){return p.section==="assistant-settings"})[0];
  if(existing)await SiteStore.updatePost(existing.id,{body:JSON.stringify(data),title:"إعدادات المساعد الذكي"});
  else await SiteStore.insertPost({section:"assistant-settings",title:"إعدادات المساعد الذكي",body:JSON.stringify(data)});
  await fetchPosts();ok.textContent="تم حفظ إعدادات المساعد الذكي.";}
 catch(e){err.textContent=arabicError(e,"تعذّر حفظ إعدادات المساعد، حاول مرة أخرى.")}}

function initAssistant(){
  if(document.getElementById("szAssistant"))return;
  var wrap=document.createElement("div");wrap.id="szAssistant";wrap.className="sz-assistant";
  wrap.innerHTML='<button type="button" class="sz-assist-fab" id="szAssistFab" aria-haspopup="dialog" aria-expanded="false" aria-label="المساعد الذكي">'
    +ico('<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>')
    +'<span>المساعد الذكي</span></button>'
    +'<section class="sz-assist-panel" id="szAssistPanel" role="dialog" aria-label="المساعد الذكي" hidden>'
    +'<header class="sz-assist-head"><div><h2>المساعد الذكي</h2><p>دليلكم في موقع الدكتور صلاح زعرب</p></div>'
    +'<button type="button" class="sz-assist-close" id="szAssistClose" aria-label="إغلاق المساعد">'+ico('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></header>'
    +'<div class="sz-assist-msgs" id="szAssistMsgs" aria-live="polite"></div>'
    +'<div class="sz-assist-chips" id="szAssistChips"></div>'
    +'<form class="sz-assist-form" id="szAssistForm"><input id="szAssistInput" type="text" placeholder="اسألوا عن كتاب أو درس أو فتوى…" aria-label="سؤالكم للمساعد" autocomplete="off"><button type="submit" aria-label="إرسال السؤال">'+ico('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>')+'</button></form></section>';
  document.body.appendChild(wrap);
  var fab=document.getElementById("szAssistFab"),panel=document.getElementById("szAssistPanel"),msgs=document.getElementById("szAssistMsgs");
  function add(html,who){var d=document.createElement("div");d.className="sz-assist-msg "+who;d.innerHTML=html;msgs.appendChild(d);
    if(who==="bot"){msgs.scrollTop=Math.max(0,d.offsetTop-12)}else{msgs.scrollTop=msgs.scrollHeight}}
  function greet(){if(!msgs.children.length)add(esc(szAssistSettings().greeting),'bot');}
  function toggle(open){panel.hidden=!open;fab.setAttribute("aria-expanded",open?"true":"false");wrap.classList.toggle("open",open);if(open){greet();var i=document.getElementById("szAssistInput");if(i)i.focus({preventScroll:true});}}
  fab.onclick=function(){toggle(panel.hidden)};
  document.getElementById("szAssistClose").onclick=function(){toggle(false)};
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden)toggle(false)});
  function ask(q){if(!q)return;add(esc(q),'user');setTimeout(function(){add(szAssistantAnswer(q),'bot')},180);}
  document.getElementById("szAssistForm").addEventListener("submit",function(e){e.preventDefault();var i=document.getElementById("szAssistInput");var q=i.value.trim();i.value="";ask(q);});
  var chipsEl=document.getElementById("szAssistChips");function renderChips(){var ch=szAssistSettings().chips||SZ_ASSIST_DEFAULT.chips;chipsEl.innerHTML=ch.map(function(c){return '<button type="button" data-q="'+esc(c[1]||c[0])+'">'+esc(c[0])+"</button>"}).join("");chipsEl.querySelectorAll("[data-q]").forEach(function(b){b.onclick=function(){ask(b.getAttribute("data-q"))}})}renderChips();
}
document.addEventListener("DOMContentLoaded",initAssistant);
if(document.readyState!=="loading")initAssistant();

})();

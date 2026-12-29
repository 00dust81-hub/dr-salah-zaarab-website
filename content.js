(function(){
"use strict";
var POSTS="salah_site_posts_v1",OWNER="salah_site_owner_v1",SESSION="salah_site_session_v1";
function load(){try{return JSON.parse(localStorage.getItem(POSTS))||[]}catch(e){return[]}}
function save(p){localStorage.setItem(POSTS,JSON.stringify(p))}
function esc(s){return String(s||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function render(){
  var posts=load();
  document.querySelectorAll(".local-posts").forEach(function(box){
    var sec=box.getAttribute("data-section");
    var mine=posts.filter(function(p){return p.section===sec});
    box.innerHTML=mine.map(function(p){
      var link=p.link?'<p><a class="btn" href="'+esc(p.link)+'" target="_blank" rel="noopener">فتح الرابط</a></p>':"";
      return '<article class="post"><h3>'+esc(p.title)+'</h3><div class="meta">'+esc(p.date)+'</div><p>'+esc(p.body).replace(/\n/g,"<br>")+'</p>'+link+'</article>';
    }).join("");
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
function showPanel(on){
  var panel=document.getElementById("panel"),form=document.getElementById("loginForm");
  if(panel)panel.classList.toggle("open",!!on);
  if(form)form.style.display=on?"none":"";
  if(on)renderMine();
}
function renderMine(){
  var box=document.getElementById("myPosts");if(!box)return;
  var posts=load();
  box.innerHTML=posts.length?posts.map(function(p,i){
    return '<div class="post"><h3>'+esc(p.title)+'</h3><div class="meta">'+esc(p.section)+" • "+esc(p.date)+'</div><button class="del" data-del="'+i+'" type="button">حذف</button></div>';
  }).join(""):'<p class="note">لا محتوى منشور بعد على هذا الجهاز.</p>';
  box.querySelectorAll("[data-del]").forEach(function(b){
    b.onclick=function(){var p=load();p.splice(+b.getAttribute("data-del"),1);save(p);renderMine();render();};
  });
}
document.addEventListener("DOMContentLoaded",function(){
  render();
  var form=document.getElementById("loginForm");
  if(sessionStorage.getItem(SESSION)==="1")showPanel(true);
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
  var pf=document.getElementById("postForm");
  if(pf)pf.addEventListener("submit",function(e){
    e.preventDefault();
    var posts=load();
    posts.unshift({
      section:document.getElementById("pSection").value,
      title:document.getElementById("pTitle").value.trim(),
      body:document.getElementById("pBody").value.trim(),
      link:document.getElementById("pLink").value.trim(),
      date:new Date().toLocaleDateString("ar-EG")
    });
    save(posts);pf.reset();
    document.getElementById("postOk").textContent="تم النشر على هذا الجهاز، وسيظهر في قسمه بالموقع.";
    renderMine();render();
  });
  var lo=document.getElementById("logout");
  if(lo)lo.onclick=function(){sessionStorage.removeItem(SESSION);showPanel(false);};
});
})();

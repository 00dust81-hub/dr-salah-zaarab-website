(function(){
"use strict";
var SUPABASE_URL="https://sjwncgaopectjwrlnzxf.supabase.co";
var SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqd25jZ2FvcGVjdGp3cmxuenhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1NTE1MTAsImV4cCI6MjExNDEyNzUxMH0.6IYUFDWosDYLM6HRxAjF2lm5hk-3wFP7tBYmQqEf_UE";
window.SALAH_SUPABASE=null;
if(window.supabase&&window.supabase.createClient){
  window.SALAH_SUPABASE=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
}
})();

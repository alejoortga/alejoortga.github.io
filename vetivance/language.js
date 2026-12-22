(()=>{const ok=['es','en'];let lang;try{lang=new URLSearchParams(location.search).get('lang')||localStorage.getItem('vetivance-language')}catch{}
if(!ok.includes(lang))lang=(navigator.language||'es').startsWith('es')?'es':'en';
function set(v){lang=v;document.documentElement.lang=v;document.querySelectorAll('[data-language]').forEach(e=>e.hidden=e.dataset.language!==v);document.querySelectorAll('[data-set-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.setLanguage===v)));try{localStorage.setItem('vetivance-language',v)}catch{}}
document.querySelectorAll('[data-set-language]').forEach(b=>b.addEventListener('click',()=>set(b.dataset.setLanguage)));set(lang)})();

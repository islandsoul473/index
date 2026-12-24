'use strict';
(function(){
  const known=new Set(['home','explore','tours','calendar','reviews']);
  const updateScreen=()=>{
    const requested=location.hash.slice(1);
    const screen=known.has(requested)?requested:'home';
    document.body.dataset.appScreen=screen;
    document.querySelectorAll('.app-nav [data-tab]').forEach(el=>{
      if(el.dataset.tab===screen) el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    if(screen==='explore')requestAnimationFrame(()=>{if(typeof map!=='undefined'&&map)map.invalidateSize()});
    if(requested!=='driver')window.scrollTo({top:0,behavior:'instant'});
  };
  window.addEventListener('hashchange',updateScreen);
  document.querySelectorAll('.app-nav a, #appQuick a').forEach(a=>a.addEventListener('click',()=>requestAnimationFrame(updateScreen)));
  updateScreen();
  let installEvent=null;
  const install=document.getElementById('installApp'),help=document.getElementById('installHelp');
  const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if(!standalone){
    install.hidden=false;
    window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;});
    install.addEventListener('click',async()=>{
      if(installEvent){
        await installEvent.prompt(); const choice=await installEvent.userChoice;installEvent=null;
        if(choice.outcome==='accepted'){install.hidden=true;help.hidden=true;}
      }else{
        help.textContent=/iPhone|iPad|iPod/i.test(navigator.userAgent)?'In Safari, tap Share, then Add to Home Screen.':'Open your browser menu and choose Install app or Add to Home screen.';
        help.hidden=false;
      }
    });
    window.addEventListener('appinstalled',()=>{install.hidden=true;help.hidden=true;});
  }
  if('serviceWorker' in navigator && window.isSecureContext){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
  }
})();

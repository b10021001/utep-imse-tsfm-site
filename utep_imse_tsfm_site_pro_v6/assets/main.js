(function(){
  const themeBtn = document.getElementById('toggleTheme');
  const motionBtn = document.getElementById('toggleMotion');
  const root = document.documentElement;

  themeBtn && themeBtn.addEventListener('click', () => {
    const dark = root.getAttribute('data-theme') !== 'light';
    root.setAttribute('data-theme', dark ? 'light' : 'dark');
    if(dark){
      // light palette
      root.style.setProperty('--bg','#ffffff');
      root.style.setProperty('--bg-panel','#f6f7fb');
      root.style.setProperty('--bg-card','#ffffff');
      root.style.setProperty('--text','#0c1433');
      root.style.setProperty('--text-dim','#27346a');
      root.style.setProperty('--border','#d7def7');
      document.body.style.background = '#f3f6ff';
    }else{
      // dark palette (default)
      root.style.removeProperty('--bg');
      root.style.removeProperty('--bg-panel');
      root.style.removeProperty('--bg-card');
      root.style.removeProperty('--text');
      root.style.removeProperty('--text-dim');
      root.style.removeProperty('--border');
      document.body.style.background = 'linear-gradient(180deg,#0A0F21 0%, #0D1530 100%)';
    }
  });

  let reduceMotion = false;
  motionBtn && motionBtn.addEventListener('click', () => {
    reduceMotion = !reduceMotion;
    document.body.dataset.reduceMotion = reduceMotion ? '1' : '0';
    alert(reduceMotion ? 'Motion reduced.' : 'Motion restored.');
  });

  // Copy buttons
  document.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-target');
      const el = document.getElementById(id);
      if(!el) return;
      const text = el.innerText;
      navigator.clipboard.writeText(text).then(() => {
        btn.textContent = 'Copied!';
        setTimeout(()=> btn.textContent='Copy Starter Cell', 1200);
      });
    });
  });
})();

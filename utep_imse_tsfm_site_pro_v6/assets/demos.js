// Helpers
const PI = Math.PI;
function lerp(a,b,t){ return a+(b-a)*t; }
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function prng(seed){ let s=seed; return ()=> (s=(s*1664525+1013904223)%4294967296)/4294967296; }

// Respect "Reduce Motion" toggle
function motionOn(){ return (document.body.dataset.reduceMotion!=='1'); }

/* ----------------- MoE Demo ----------------- */
(function(){
  const canvas = document.getElementById('moeCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const kSlider = document.getElementById('moeK');
  const tauSlider = document.getElementById('moeTau');

  const W = canvas.width, H = canvas.height;
  const experts = 4;
  const tokens = 10;
  const rng = prng(7);

  function drawBox(x,y,w,h,color,label){
    ctx.fillStyle = '#0C1433';
    ctx.strokeStyle = '#AFC4FF';
    ctx.lineWidth = 4;
    ctx.fillRect(x,y,w,h);
    ctx.strokeRect(x,y,w,h);
    ctx.fillStyle = color;
    ctx.font = 'bold 16px system-ui';
    ctx.fillText(label, x+10, y+h/2+6);
  }

  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle = '#091234';
    ctx.fillRect(0,0,W,H);

    // Columns: tokens -> gate -> experts -> output
    const colX = [80, 280, 520, 880];
    const rowY = Array.from({length: tokens}, (_,i)=> 40 + i*28);

    // Gate box
    drawBox(colX[1]-60, 60, 120, H-120, '#fff', 'Router');

    // Expert boxes
    const exH = 60, exW = 120;
    const gaps = (H - 2*50 - experts*exH) / (experts-1);
    const exYs = Array.from({length: experts}, (_,i)=> 50 + i*(exH+gaps));
    for(let i=0;i<experts;i++){
      drawBox(colX[2]-exW/2, exYs[i], exW, exH, '#fff', `Expert ${i+1}`);
    }

    // Output box
    drawBox(colX[3]-60, H/2-30, 120, 60, '#fff', 'Output');

    // Tokens
    const t = Date.now() * 0.001;
    const K = parseInt(kSlider.value,10);
    const tau = parseFloat(tauSlider.value);

    for(let i=0;i<tokens;i++){
      // token value = sine + noise for routing
      const val = Math.sin(t*0.8 + i*0.6) + (rng()-0.5)*0.5;
      // logits per expert
      const logits = [];
      for(let e=0;e<experts;e++){
        logits.push((Math.sin(val*2 + e) + Math.cos(i*0.2+e*1.3))*2);
      }
      // softmax with tau
      const exps = logits.map(z=>Math.exp(z/tau));
      const sum = exps.reduce((a,b)=>a+b,0);
      const probs = exps.map(z=>z/sum);
      // top-k
      const idx = probs.map((p,i)=>[p,i]).sort((a,b)=>b[0]-a[0]).slice(0,K).map(x=>x[1]);

      // Draw token
      const y = rowY[i];
      ctx.fillStyle = '#FF8200';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(colX[0], y, 8, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();

      // token -> router
      ctx.strokeStyle = '#FFD28A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(colX[0]+10, y);
      ctx.lineTo(colX[1]-70, y);
      ctx.stroke();

      // router -> experts
      idx.forEach(e => {
        const exY = exYs[e] + exH/2;
        ctx.strokeStyle = ['#39F','#0FF','#FF0','#F0F'][e%4];
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(colX[1]+60, y);
        // curve
        const cx = lerp(colX[1]+60, colX[2]-60, 0.5);
        const cy = lerp(y, exY, 0.5);
        if(motionOn()){
          ctx.bezierCurveTo(cx, y, cx, exY, colX[2]-60, exY);
        }else{
          ctx.lineTo(colX[2]-60, exY);
        }
        ctx.stroke();

        // experts -> output
        ctx.strokeStyle = '#B4FFB8';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(colX[2]+60, exY);
        ctx.lineTo(colX[3]-60, H/2);
        ctx.stroke();
      });
    }

    if(motionOn()) requestAnimationFrame(draw); else setTimeout(draw, 500);
  }
  draw();
})();


/* ----------------- Retrieval Demo ----------------- */
(function(){
  const canvas = document.getElementById('retrievalCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const kSlider = document.getElementById('ragK');
  const tauSlider = document.getElementById('ragTau');

  const W = canvas.width, H = canvas.height;
  const repoRows = 3, repoCols = 8;
  const cellW = 100, cellH = 50, gridOffsetX = 40, gridOffsetY = 250;

  // Generate repository wavelets
  function genSeries(seed, n=64){
    const rand = prng(seed);
    const s = [];
    let phase = rand()*Math.PI*2;
    const freq = 0.18 + rand()*0.25;
    const amp  = 12 + rand()*16;
    for(let i=0;i<n;i++){
      s.push(amp * Math.sin(i*freq + phase) + (rand()-0.5)*4);
    }
    return s;
  }
  const repo = Array.from({length: repoRows*repoCols}, (_,i)=> genSeries(100+i, 64));

  function drawSeries(x,y,arr,w=220,h=120,color='#9bb8ff', thick=4){
    const n = arr.length;
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.beginPath();
    for(let i=0;i<n;i++){
      const px = x + (i/(n-1))*w;
      const py = y + h*0.5 - arr[i]*0.35;
      if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
    }
    ctx.stroke();
  }

  function cosineSim(a,b){
    let dot=0,na=0,nb=0;
    for(let i=0;i<a.length;i++){ dot += a[i]*b[i]; na += a[i]*a[i]; nb += b[i]*b[i]; }
    return dot / (Math.sqrt(na)*Math.sqrt(nb) + 1e-6);
  }

  const query = genSeries(7,64);

  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle = '#091234';
    ctx.fillRect(0,0,W,H);

    // Query plot (top)
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px system-ui';
    ctx.fillText('Query window', 40, 28);
    drawSeries(40, 36, query, 860, 160, '#4BD1FF', 5);

    // Repository grid
    ctx.fillStyle = '#fff';
    ctx.fillText('Repository (candidates)', gridOffsetX, gridOffsetY-10);
    const K = parseInt(kSlider.value,10), tau = parseFloat(tauSlider.value);
    const scored = repo.map((r,idx)=> ({idx, score: cosineSim(query, r)}))
                       .sort((a,b)=>b.score-a.score);

    const selected = scored.filter(x=>x.score >= tau).slice(0,K).map(x=>x.idx);

    for(let r=0;r<repoRows;r++){
      for(let c=0;c<repoCols;c++){
        const i = r*repoCols+c;
        const x = gridOffsetX + c*(cellW+16);
        const y = gridOffsetY + r*(cellH+26);
        ctx.fillStyle = selected.includes(i) ? '#2E7D32' : '#0C1433';
        ctx.strokeStyle = selected.includes(i) ? '#B9FFBF' : '#3B4C9A';
        ctx.lineWidth = 4.5;
        ctx.fillRect(x,y, cellW, cellH);
        ctx.strokeRect(x,y, cellW, cellH);

        // tiny sparkline
        const arr = repo[i];
        ctx.strokeStyle = selected.includes(i) ? '#FFE066' : '#8AA4FF';
        ctx.lineWidth = selected.includes(i) ? 3.5 : 2.5;
        ctx.beginPath();
        for(let t=0;t<arr.length;t+=4){
          const px = x + (t/64)*cellW;
          const py = y + cellH*0.5 - arr[t]*0.05;
          if(t===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
        }
        ctx.stroke();
      }
    }

    // Fused forecast
    const chosen = selected.map(i=> repo[i]);
    const fused = query.map((q, i)=> {
      if(chosen.length===0) return q*0.0;
      let s = 0;
      chosen.forEach(arr => s += arr[i]);
      return s / chosen.length;
    });
    ctx.fillStyle = '#fff';
    ctx.fillText('Fused (retrieved) context + forecast', 40, 220);
    drawSeries(40, 228, fused, 860, 160, '#C77DFF', 5);
    // forecast overlay (simplified extrapolation)
    const forecast = fused.map((v,i)=> v*0.8 + query[i]*0.2);
    drawSeries(40, 228, forecast, 860, 160, '#FF8200', 4);

    if(motionOn()) requestAnimationFrame(draw); else setTimeout(draw, 600);
  }
  draw();
})();

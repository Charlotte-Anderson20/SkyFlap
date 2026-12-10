(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('stageWrap');
  const $ = id => document.getElementById(id);
  const ui = {start:$('startOverlay'), pause:$('pauseOverlay'), over:$('gameOverOverlay'), hud:$('hud'), score:$('score'), best:$('bestTop'), finalScore:$('finalScore'), finalBest:$('finalBest'), status:$('statusLabel'), level:$('levelChip'), pauseBtn:$('pauseBtn'), soundBtn:$('soundBtn')};
  let W=0,H=0,dpr=1, state='ready', last=0, raf=0, score=0, best=Number(localStorage.getItem('skyflap-best')||0), soundOn=true, audioCtx=null;
  let bird, pipes=[], particles=[], elapsed=0, spawnTimer=0, worldTime=0, shake=0;
  const BASE_GAP=166, PIPE_W=66, PIPE_SPACING=245;
  ui.best.textContent=best;

  function resize(){const r=stage.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);W=r.width;H=r.height;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(state==='ready'||state==='over')draw();}
  window.addEventListener('resize',resize);
  function reset(){score=0;elapsed=0;spawnTimer=0;worldTime=0;shake=0;pipes=[];particles=[];bird={x:W*.29,y:H*.47,vy:0,r:13,rot:0};ui.score.textContent='0';ui.hud.hidden=false;ui.level.textContent='LEVEL 01';}
  function start(){reset();state='playing';ui.start.hidden=true;ui.pause.hidden=true;ui.over.hidden=true;ui.status.textContent='IN FLIGHT';ui.pauseBtn.textContent='Ⅱ';flap();last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}
  function flap(){if(state!=='playing')return;bird.vy=-390;emit(bird.x-10,bird.y+5,5,'#fff0c4');tone(520,.045);}
  function pause(){if(state==='playing'){state='paused';ui.pause.hidden=false;ui.status.textContent='PAUSED';ui.pauseBtn.textContent='▶';}else if(state==='paused'){state='playing';ui.pause.hidden=true;ui.status.textContent='IN FLIGHT';ui.pauseBtn.textContent='Ⅱ';last=performance.now();raf=requestAnimationFrame(loop);}}
  function gameOver(){if(state!=='playing')return;state='over';shake=9;ui.status.textContent='FLIGHT COMPLETE';ui.hud.hidden=true;ui.finalScore.textContent=score; if(score>best){best=score;localStorage.setItem('skyflap-best',best);}ui.best.textContent=best;ui.finalBest.textContent=best;ui.over.hidden=false;tone(150,.18,'sawtooth');}
  function difficulty(){return Math.min(1,score/32);}
  function gapSize(){return BASE_GAP-difficulty()*25;}
  function speed(){return 190+difficulty()*65;}
  function spawnPipe(){const gap=gapSize();const margin=68;const min=margin+gap/2,max=H-margin-gap/2;let center=min+Math.random()*(max-min);if(pipes.length){const prev=pipes[pipes.length-1];const prevCenter=prev.gapY;const maxShift=Math.min(95,gap*.55);center=Math.max(prevCenter-maxShift,Math.min(prevCenter+maxShift,center));center=Math.max(min,Math.min(max,center));}pipes.push({x:W+24,gapY:center,gap,passed:false,seed:Math.random()*10});}
  function loop(now){if(state!=='playing')return;const dt=Math.min((now-last)/1000,.033);last=now;update(dt);draw();raf=requestAnimationFrame(loop);}
  function update(dt){elapsed+=dt;worldTime+=dt;spawnTimer+=dt;const interval=Math.max(1.18,1.43-difficulty()*.16);if(spawnTimer>=interval){spawnTimer-=interval;spawnPipe();}const v=speed();bird.vy+=1080*dt;bird.y+=bird.vy*dt;bird.rot=Math.max(-.48,Math.min(1.15,bird.vy/560));for(const p of pipes){p.x-=v*dt;if(!p.passed&&p.x+PIPE_W<bird.x){p.passed=true;score++;ui.score.textContent=score;ui.level.textContent=`LEVEL ${String(1+Math.floor(score/8)).padStart(2,'0')}`;tone(760,.055);emit(bird.x,bird.y,7,'#fff1bd');}}
    pipes=pipes.filter(p=>p.x>-PIPE_W-10);particles.forEach(q=>{q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=300*dt;q.life-=dt;});particles=particles.filter(q=>q.life>0);
    if(bird.y-bird.r<0||bird.y+bird.r>H||pipes.some(p=>bird.x+bird.r>p.x&&bird.x-bird.r<p.x+PIPE_W&&(bird.y-bird.r<p.gapY-p.gap/2||bird.y+bird.r>p.gapY+p.gap/2)))gameOver();}
  function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function drawBackground(){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#dceaff');g.addColorStop(.62,'#eaf4ff');g.addColorStop(1,'#f5f8ff');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // soft sun
    const sun=ctx.createRadialGradient(W*.78,H*.18,4,W*.78,H*.18,100);sun.addColorStop(0,'rgba(255,255,255,.9)');sun.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=sun;ctx.fillRect(W*.78-100,H*.18-100,200,200);
    for(let i=0;i<6;i++){let x=((i*177-worldTime*12)%(W+160)+W+160)%(W+160)-80;let y=H*(.15+(i%3)*.19);drawCloud(x,y,.65+(i%2)*.25,.24);}
    ctx.fillStyle='rgba(166,198,239,.23)';ctx.beginPath();ctx.moveTo(0,H*.82);for(let x=0;x<=W;x+=35)ctx.lineTo(x,H*.78+Math.sin(x*.012+worldTime*.25)*12);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
  }
  function drawCloud(x,y,s,a){ctx.save();ctx.globalAlpha=a;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,18*s,0,Math.PI*2);ctx.arc(x+20*s,y-8*s,23*s,0,Math.PI*2);ctx.arc(x+43*s,y,17*s,0,Math.PI*2);ctx.arc(x+22*s,y+6*s,18*s,0,Math.PI*2);ctx.fill();ctx.restore();}
  function drawPipe(p){const top=p.gapY-p.gap/2,bottom=p.gapY+p.gap/2;const grad=ctx.createLinearGradient(p.x,0,p.x+PIPE_W,0);grad.addColorStop(0,'#65cdb3');grad.addColorStop(.45,'#8ce0c8');grad.addColorStop(1,'#54b99f');ctx.fillStyle=grad;roundedRect(p.x, -8,PIPE_W,top+8,12);roundedRect(p.x,bottom,PIPE_W,H-bottom+8,12);ctx.fillStyle='rgba(255,255,255,.34)';roundedRect(p.x+10,Math.max(0,top-8),7,Math.max(0,top-20),4);roundedRect(p.x+10,bottom+13,7,Math.max(0,H-bottom-25),4);ctx.fillStyle='#4eae98';roundedRect(p.x-5,top-15,PIPE_W+10,17,7);roundedRect(p.x-5,bottom-2,PIPE_W+10,17,7);ctx.fillStyle='rgba(255,255,255,.35)';roundedRect(p.x+4,top-12,8,9,4);roundedRect(p.x+4,bottom+1,8,9,4);}
  function drawBird(){if(!bird)return;ctx.save();ctx.translate(bird.x,bird.y);ctx.rotate(bird.rot);ctx.shadowColor='rgba(210,143,53,.28)';ctx.shadowBlur=13;ctx.fillStyle='#ffbf63';ctx.beginPath();ctx.ellipse(0,0,15,12,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#ffe19a';ctx.beginPath();ctx.ellipse(-4,4,8,5,-.4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f29d4d';ctx.beginPath();ctx.moveTo(12,-1);ctx.lineTo(21,2);ctx.lineTo(12,5);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(6,-5,4.1,0,Math.PI*2);ctx.fill();ctx.fillStyle='#35435c';ctx.beginPath();ctx.arc(7,-5,1.8,0,Math.PI*2);ctx.fill();ctx.restore();}
  function draw(){if(!W||!H)return;ctx.save();if(shake>0){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.86;}drawBackground();pipes.forEach(drawPipe);particles.forEach(q=>{ctx.globalAlpha=Math.max(0,q.life/.5);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,q.size*Math.max(.2,q.life/.5),0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;if(bird)drawBird();ctx.restore();}
  function emit(x,y,n,color){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*100,vy:(Math.random()-.5)*100,life:.35+Math.random()*.2,size:2+Math.random()*3,color});}
  function tone(freq,duration,type='sine'){if(!soundOn)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.045,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch(e){}}
  function action(){if(state==='ready'||state==='over'){start();return;}if(state==='playing')flap();}
  $('startBtn').addEventListener('click',start);$('restartBtn').addEventListener('click',start);$('resumeBtn').addEventListener('click',pause);ui.pauseBtn.addEventListener('click',()=>{if(state==='playing'||state==='paused')pause();});ui.soundBtn.addEventListener('click',()=>{soundOn=!soundOn;ui.soundBtn.textContent=soundOn?'♪':'♫̸';ui.soundBtn.style.color=soundOn?'':'#c1a1a1';});
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();action();});window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();if(state==='paused')return;action();}if(e.code==='Escape'&&(state==='playing'||state==='paused'))pause();});
  resize();draw();
})();

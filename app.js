'use strict';
const $ = id => document.getElementById(id);
if (window.katex) {
  for (const node of document.querySelectorAll('[data-tex]')) {
    katex.render(node.textContent, node, {displayMode: node.tagName === 'DIV', throwOnError: false});
  }
}
const scores = {
  10: [['4.723','0.1093','0.1948','0.8294','21.65'],['4.752','0.1471','0.2691','0.7717','18.61'],['4.743','0.3647','0.5954','0.5669','12.88']],
  17: [['2.841','0.0419','0.0599','0.9445','29.24'],['2.860','0.0542','0.0809','0.9287','27.36'],['2.848','0.2338','0.4242','0.6645','14.91']],
  25: [['1.977','0.0225','0.0250','0.9754','34.88'],['1.961','0.0411','0.0540','0.9554','30.72'],['1.956','0.1487','0.2700','0.7701','18.06']]
};
const labels = {full:'FULL',mc:'MeanCache',native:'Reduced-step'};
const groups=[
  ['Exact calls',{lemica:'LeMiCa',copy:'Copy'}],
  ['Adaptive calls',{tea:'TeaCache',mag:'MagCache'}],
  ['Feature reuse',{dbc06:'DBCache 0.6',dbc15:'DBCache 1.5',dbts:'DBC + TS',ts:'TaylorSeer'}]
];
for(const [title,methods] of groups){
  Object.assign(labels,methods);
  for(const select of [$('reference'),$('gridRef')]){
    const group=document.createElement('optgroup');
    group.label=title;
    for(const [key,label] of Object.entries(methods))group.append(new Option(label,key));
    select.append(group);
  }
}
function costNote(method){
  if(method in groups[2][1])return 'FEC measures compute in equivalent full model calls.';
  if(method in groups[1][1])return 'The baseline call count varies by prompt.';
  if(method==='copy')return 'Copy reuses the latest prediction on MeanCache’s schedule.';
  return '';
}
const query = new URLSearchParams(location.search);
let sample = samples.find(s => s.id===Number(query.get('prompt'))) || samples[0];
let budget = [10,17,25].includes(+query.get('calls')) ? +query.get('calls') : 17;
let ref = Object.hasOwn(labels,query.get('vs')) ? query.get('vs') : 'full';
let version=0;

function drawWaves(){
  const curves=[];
  for(let i=0;i<24;i++){
    const f=i/23;
    curves.push(`<path d="M-20 ${60+f*193} C100 ${10+f*325} 168 ${315-240*f} 270 ${205-89*f} S345 ${90+f*105} 445 ${143+95*f}" />`);
  }
  const field = `<g stroke="url(#fade)" fill="none" stroke-width="1.15">${curves.join('')}</g>
    <path d="M-20 150 C100 160 168 203 270 163 S345 139 445 187" fill="none" stroke="url(#deep)" stroke-width="2.3"/>
    <g fill="#2656ee" stroke="white" stroke-width="2"><circle cx="75" cy="165" r="6"/><circle cx="181" cy="180" r="5"/><circle cx="270" cy="163" r="4"/></g>`;
  $('waves').innerHTML=`<defs>
    <linearGradient id="fade"><stop stop-color="#1647ff" stop-opacity=".53"/><stop offset=".58" stop-color="#5995ff" stop-opacity=".46"/><stop offset="1" stop-color="#88b8ff" stop-opacity="0"/></linearGradient>
    <linearGradient id="deep"><stop stop-color="#2352f0"/><stop offset=".58" stop-color="#2352f0"/><stop offset="1" stop-color="#2352f0" stop-opacity="0"/></linearGradient>
    </defs>${field}<g transform="translate(1440 353) rotate(180)">${field}</g>`;
}
drawWaves();
// Reference-free proxy means from Appendix D.4.2, original systems only.
const quality = {
  10:[['0.33436','1.2075','0.2962','0.8532'],['0.33449','1.2049','0.2960','0.8607'],['0.32953','0.7645','0.2468','0.8249']],
  17:[['0.33456','1.2130','0.2997','0.8575'],['0.33287','1.2245','0.2990','0.8573'],['0.33718','1.1135','0.2874','0.8512']],
  25:[['0.33430','1.2187','0.3004','0.8557'],['0.33230','1.2203','0.3000','0.8551'],['0.33377','1.2003','0.2991','0.8591']]
};
function renderScores(metric){
  const free=metric==='quality';
  const names=free?['CLIP-G ↑','IR ↑','HPS ↑','VQA ↑']:['L1 ↓','LPIPS ↓','SSIM ↑','PSNR ↑'];
  $('columns').innerHTML=['Method','Speedup',...names].map(n=>'<th scope="col">'+n+'</th>').join('');
  $('metricCaption').textContent='Qwen-Image on 200 prompts, seed 42. '+(free?'Higher scores are better.':'Arrows indicate the better direction.');
  $('metricNote').textContent=free?'CLIP-G and VQAScore (VQA) assess prompt alignment. ImageReward (IR) and HPSv2.1 (HPS) predict preference. These are automated scores, not human ratings.':'L1 measures the final latent difference. LPIPS, SSIM and PSNR compare the decoded images with their paired FULL-50 outputs.';
  $('scores').replaceChildren();
  for(const [n,rows] of Object.entries(scores)){
    rows.forEach((values,i)=>{
      const tr=document.createElement('tr');
      if(!i) tr.dataset.first='';
      const data=free?[values[0],...quality[n][i]]:values;
      tr.innerHTML='<td><small>'+n+' calls </small>'+['BoundaryDelta','MeanCache','Reduced-step'][i]+'</td>'+data.map((v,j)=>'<td>'+v+(j?'':'×')+'</td>').join('');
      $('scores').append(tr);
    });
  }
  document.querySelectorAll('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.metric===metric));
}
document.querySelectorAll('[data-metric]').forEach(b=>b.onclick=()=>renderScores(b.dataset.metric));
renderScores('fidelity');

function inspectStep(){
  const index=Number($('step').value)-1;
  const anchors=schedules[budget];
  const full=anchors.includes(index);
  const past=anchors.filter(i=>i<index).slice(-2);
  [...$('track').children].forEach((bar,i)=>{
    bar.classList.toggle('active',i===index);
    bar.classList.toggle('anchor',!full && past.includes(i));
  });
  $('prev').disabled=index===0;
  $('next').disabled=index===49;
  const info=full?'Run the transformer and save its prediction as an anchor.':
    'Use the predictions from steps <b>'+ (past[0]+1)+'</b> and <b>'+(past[1]+1)+'</b> to advance without a model call.';
  $('readout').innerHTML='<strong>Step '+(index+1)+' · '+(full?'Model call':'Cached update')+'</strong><span>'+info+'</span>';
  $('step').setAttribute('aria-valuetext',$('readout').innerText);
}
$('step').oninput=inspectStep;
$('prev').onclick=()=>{$('step').stepDown();inspectStep()};
$('next').onclick=()=>{$('step').stepUp();inspectStep()};

// Screen y decreases with velocity. Equally spaced Bezier abscissae give
// linear normalized time; the endpoint derivatives are U-L and R-U.
function profileAt(percent){
  const start=146, end=50, provisional=start+(end-start)*percent/100;
  const avg=(start+end)*5/12+provisional/6;
  const c1=start+(provisional-start)/3, c2=end-(end-provisional)/3;
  const curve='M36 '+start+'C132 '+c1+' 228 '+c2+' 324 '+end;
  return {curve,avg,c1,c2};
}
$('family').innerHTML=[-50,0,50,100,150].map(t=>'<path d="'+profileAt(t).curve+'"/>').join('');
function showProfile(mean,animate=true){
  const t=Number($('bend').value);
  const {curve,avg,c1,c2}=profileAt(t);
  $('tangents').setAttribute('d','M36 146L132 '+c1+'M324 50L228 '+c2);
  $('avgLabel').setAttribute('y',avg-9);
  $('bend').setAttribute('aria-valuetext',t+' percent of the change from left to right, relative to the left velocity');
  $('line').setAttribute('d',curve);
  $('mean').setAttribute('d','M36 '+avg+'H324');
  const area=$('area');
  const next=(mean?'M36 '+avg+'C132 '+avg+' 228 '+avg+' 324 '+avg:curve)+'V180H36Z';
  const previous=area.getAttribute('d');
  area.setAttribute('d',next);
  area.replaceChildren();
  if(animate && previous!==next && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    // Every intermediate curve also has the same integral.
    const tween=document.createElementNS('http://www.w3.org/2000/svg','animate');
    for(const [k,v] of Object.entries({attributeName:'d',from:previous,to:next,dur:'0.38s',begin:'indefinite'}))tween.setAttribute(k,v);
    area.replaceChildren(tween);
    tween.beginElement();
  }
  $('profile').classList.toggle('flat',mean);
  if(animate) $('shapeNote').textContent=mean?'The rectangle and the spline enclose the same area. Its height is the average velocity.':'Move the slider to change the two orange tangents. The endpoints stay fixed, but the shaded area changes.';
  document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.shape==='mean')===mean));
}
document.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>showProfile(b.dataset.shape==='mean'));
$('bend').oninput=()=>showProfile($('profile').classList.contains('flat'),false);
showProfile(false);

// A scalar example with L=1, R=5, provisional velocity 2.
const weights=[1,5,1,3];
const plots=[...document.querySelectorAll('.basis svg')];
const terms=[...document.querySelectorAll('.terms label')];
for(const svg of plots){
  svg.insertAdjacentHTML('afterbegin','<path class="axes" d="M15 12V114M165 12V114M15 100H165M15 12H165"/><path class="sampleLine"/>');
  svg.insertAdjacentHTML('beforeend','<circle r="4.5"/>');
}
// Equally spaced x controls make this Bezier exactly the Hermite polynomial.
function sumPath([l,r,sl,sr],reverse=false){
  const y=v=>164-24*v;
  const a=y(l+sl/3), b=y(r-sr/3);
  return reverse ? 'L330 '+y(r)+'C230 '+b+' 130 '+a+' 30 '+y(l)
    : 'M30 '+y(l)+'C130 '+a+' 230 '+b+' 330 '+y(r);
}
function sumTerms(){
  const t=$('basisTime').valueAsNumber, u=1-t;
  const basis=[u*u*(1+2*t),t*t*(1+2*u),t*u*u,-t*t*u];
  const selected=terms.map((row,i)=>row.querySelector('input').checked?weights[i]:0);
  const complete=selected.every(v=>v!==0);
  const fmt=v=>v.toFixed(3).replace('-','−');
  let sum=0;
  plots.forEach((svg,i)=>{
    const x=15+150*t, v=basis[i], row=terms[i];
    svg.parentElement.classList.toggle('excluded',!selected[i]);
    svg.querySelector('.sampleLine').setAttribute('d','M'+x+' 12V114');
    const point=svg.querySelector('circle');
    point.setAttribute('cx',x);
    point.setAttribute('cy',100-88*v);
    row.querySelector('.product').textContent=weights[i]+' × '+(v<0?'('+fmt(v)+')':fmt(v));
    const contribution=selected[i]*v;
    row.querySelector('b').textContent=selected[i]?(contribution>0?'+':'')+fmt(contribution):'—';
    sum+=contribution;
  });
  const ref=complete?[weights[0],weights[1],0,0]:weights;
  const curve=sumPath(selected), x=30+300*t, y=164-24*sum;
  $('sumCurve').setAttribute('d',curve);
  $('sumBand').setAttribute('d',curve+sumPath(ref,true)+'Z');
  $('comparison').setAttribute('d',sumPath(ref));
  $('sumGuide').setAttribute('d','M'+x+' 20V'+Math.max(164,y));
  $('sumPoint').setAttribute('cx',x);
  $('sumPoint').setAttribute('cy',y);
  $('curveName').textContent=complete?'Full spline':'Selected sum';
  $('compareName').textContent=complete?'Zero slopes':'Full spline';
  $('sumName').textContent=(complete?'Velocity':'Partial sum')+' at τ = '+t.toFixed(1);
  $('sumValue').textContent=fmt(sum);
  const [l,r,sl,sr]=selected;
  $('sumMean').textContent=fmt((l+r)/2+(sl-sr)/12);
  $('sumDescription').textContent=$('sumName').textContent+': '+fmt(sum)+'. Dashed line: '+$('compareName').textContent+'.';
}
for(const row of terms) row.querySelector('input').onchange=sumTerms;
$('basisTime').oninput=sumTerms;
sumTerms();
function revealBasis(){
  if(location.hash==='#basis') $('basis').closest('details').open=true;
}
window.addEventListener('hashchange',revealBasis);
revealBasis();

for(const s of samples){
  const btn=document.createElement('button');
  btn.title=s.prompt;
  btn.setAttribute('aria-label','Compare: '+s.name);
  btn.innerHTML=`<img width="208" height="116" alt="" src="assets/${s.id}-thumb.webp">`;
  btn.addEventListener('click',()=>{sample=s;update()});
  $('thumbs').append(btn);
}
function renderGrid(){
  const method=$('gridRef').value;
  $('gridBudget').textContent=budget;
  $('gridCost').textContent=costNote(method);
  $('grid').replaceChildren(...[143,114,180].map(id=>{
    const item=samples.find(x=>x.id===id);
    const row=document.createElement('button');
    const cost=baselineCosts[id+'-'+method+budget];
    if(costNote(method) && method!=='copy')row.dataset.cost=cost;
    row.setAttribute('aria-label','Inspect '+item.prompt+' Compare '+labels[method]+' and BoundaryDelta');
    for(const key of ['full50','bd'+budget,method+budget]){
      const img=document.createElement('img');
      img.width=1664; img.height=928; img.loading='lazy';
      img.alt=key+' — '+item.prompt;
      img.src='assets/'+id+'-'+key+'.webp';
      row.append(img);
    }
    row.onclick=()=>{
      sample=item; ref=method;
      $('reveal').value=50;reveal();
      openComparison(row);
      update();
    };
    return row;
  }));
}
$('gridRef').addEventListener('change',renderGrid);
function reveal(){
  $('stage').style.setProperty('--reveal',$('reveal').value+'%');
  document.querySelector('.left').style.opacity=$('reveal').value<16?0:1;
  document.querySelector('.right').style.opacity=$('reveal').value>84?0:1;
  document.querySelector('.speed').style.opacity=$('reveal').value>84?0:1;
  $('reveal').setAttribute('aria-valuetext', $('reveal').value+'% baseline visible');
}
$('reveal').addEventListener('input',reveal);
reveal();
async function update(push=true){
  const request=++version;
  const count=ref==='full'?50:budget;
  const sources=['assets/'+sample.id+'-'+ref+count+'.webp','assets/'+sample.id+'-bd'+budget+'.webp'];
  $('stage').setAttribute('aria-busy','true');
  try{
    await Promise.all(sources.map(src=>{const image=new Image();image.src=src;return image.decode()}));
  }catch{
    if(request===version){
      $('prompt').textContent='Could not load this pair. Choose another image or reload the page.';
      $('stage').removeAttribute('aria-busy');
    }
    return;
  }
  if(request!==version)return;
  $('stage').removeAttribute('aria-busy');
  $('stage').dataset.sample=sample.id;
  $('speed').textContent=Number(scores[budget][0][0]).toFixed(2)+'×';
  if(!$('grid').children.length || Number($('gridBudget').textContent)!==budget)renderGrid();
  $('other').src=sources[0]; $('ours').src=sources[1];
  const cost=baselineCosts[sample.id+'-'+ref+count] || count+' calls';
  $('other').alt=labels[ref]+', '+cost+': '+sample.prompt;
  $('ours').alt='BoundaryDelta, '+budget+' calls: '+sample.prompt;
  $('baseline').textContent=labels[ref];
  $('leftcount').textContent=cost;
  $('rightcount').textContent=budget+' calls';
  $('reference').value=ref;
  $('caption').textContent='Paired Qwen-Image outputs from DrawBench, seed 42. Drag the divider to compare. '+(ref==='mc'?'MeanCache uses its released schedule.':costNote(ref));
  $('prompt').textContent='“'+sample.prompt+'”';
  [...$('thumbs').children].forEach((b,i)=>b.setAttribute('aria-pressed',samples[i]===sample));
  document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===budget));
  const speed=Number(scores[budget][0][0]).toFixed(2);
  $('finding').innerHTML='At '+budget+' calls, BoundaryDelta reduces LPIPS by <strong>'+({10:'27.6',17:'26.0',25:'53.8'})[budget]+'%</strong> compared with released MeanCache and achieves a <strong>'+speed+'× speedup</strong> over the full Qwen-Image sampler.';
  $('callTitle').textContent=budget;
  if($('track').dataset.calls!==String(budget)){
    $('track').dataset.calls=budget;
    $('track').innerHTML=Array.from({length:50},(_,i)=>'<i class="'+(schedules[budget].includes(i)?'on':'')+'"></i>').join('');
    $('stats').innerHTML='<strong>'+budget+' model calls</strong> and '+(50-budget)+' cached updates. That’s '+(100-budget*2)+'% fewer calls than FULL-50.';
    inspectStep();
  }
  if(push && location.protocol!=='file:'){
    const url=new URL(location.href);
    url.searchParams.set('prompt',sample.id);
    url.searchParams.set('calls',budget);
    url.searchParams.set('vs',ref);
    history.replaceState(null,'',url);
  }
}
$('reference').addEventListener('change',e=>{ref=e.target.value;update()});
document.querySelectorAll('[data-n]').forEach(b=>b.addEventListener('click',()=>{budget=+b.dataset.n;update()}));
update(false);
const box=$('lightbox');
const zoom=$('studyZoom');
const enlarged=zoom.querySelector('img');
for(const link of document.querySelectorAll('.triptych a')){
  link.title='Enlarge image';
  link.setAttribute('aria-haspopup','dialog');
  link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    enlarged.alt=link.querySelector('img').alt;
    enlarged.src=link.href;
    zoom.showModal();
  });
}
zoom.querySelector('button').onclick=()=>zoom.close();
zoom.onclick=event=>{if(event.target===zoom)zoom.close()};
function toggleIcon(open){
  $('expandBtn').querySelector('use').setAttribute('href',open?'#close':'#expand');
  $('expandBtn').setAttribute('aria-label',open?'Close full comparison':'View full images');
}
let returnTo;
function openComparison(trigger){
  returnTo=trigger;
  box.append($('stage'));
  toggleIcon(true);
  box.showModal();
}
$('expandBtn').addEventListener('click',()=>{
  if(box.open)box.close();
  else openComparison($('expandBtn'));
});
box.addEventListener('click',e=>{if(e.target===box)box.close()});
box.addEventListener('close',()=>{
  $('compare').prepend($('stage'));
  toggleIcon(false);
  returnTo.focus({preventScroll:true});
});
$('saveBib').href='data:text/plain;charset=utf-8,'+encodeURIComponent($('bib').textContent+'\n');
$('copyBtn').addEventListener('click',async()=>{
  const label=$('copyBtn').querySelector('span');
  try{await navigator.clipboard.writeText($('bib').textContent);label.textContent='Copied'}
  catch{
    const range=document.createRange();range.selectNodeContents($('bib'));
    const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    label.textContent='Selected — copy manually';
  }
  setTimeout(()=>label.textContent='Copy BibTeX',2600);
});

const $ = id => document.getElementById(id);
const storageKey = 'hanzi-extra-lessons-v1';
let extras = [];
try { extras = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch {}
const requestedGrade=new URLSearchParams(window.location.search).get('grade');
const embeddedGrade=window.self!==window.top && (requestedGrade==='1'||requestedGrade==='5') ? Number(requestedGrade) : null;
let grade=1;
const fiveLessons=gradeFive.map(([title,list,word,sentence,,,,vocab])=>{
  const items=list.split(' ').map(item=>item.split(':'));
  const lead=items[0][0];
  return [title,items.map(([char])=>char).join(''),vocab,
    [lead,'',dictionaryRadicals[lead],taiwanStrokes[lead].medians.length,word,sentence].join('|')];
});
const currentLessons=()=>grade===5 ? fiveLessons : [...lessons,...extras];
const gradeFiveEdition='kan115';
let questions = [];
let advanceTimer;
let round=0;
let linkedRound=null;
function celebrate(icons) {
  const star=document.createElement('span');
  star.className='spark';
  star.textContent=icons;
  star.setAttribute('aria-hidden','true');
  document.body.append(star);
  setTimeout(()=>star.remove(),900);
}
let mistakes = [];
let expectedAnswer = "";
let firstTry = 0, missed = false;
const gradeKey = "hanzi-grades-v1";
let grades = [];
try { grades = JSON.parse(localStorage.getItem(gradeKey) || "[]"); } catch {}
let active = 0, step = 0, stars = 0, solved = false, muted = false, audio;
const shuffle = items => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
};
function button(label,action,parent,className='') {
  const element = document.createElement('button');
  element.type='button'; element.textContent=label; element.className=className;
  element.onclick=action; parent.append(element); return element;
}
function tone(ok) {
  if (muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audio ||= new Audio();
    audio.resume().catch(() => {});
    (ok ? [523,659,784] : [210,180]).forEach((frequency,i) => {
      const oscillator=audio.createOscillator(), volume=audio.createGain(), t=audio.currentTime+i*.12;
      oscillator.frequency.setValueAtTime(frequency,t);
      if(ok) oscillator.type='triangle';
      else oscillator.frequency.exponentialRampToValueAtTime(frequency/3,t+.12);
      volume.gain.setValueAtTime(.10,t);
      volume.gain.exponentialRampToValueAtTime(.001,t+.17);
      oscillator.connect(volume); volume.connect(audio.destination);
      oscillator.start(t); oscillator.stop(t+.18);
    });
  } catch {}
}
function speak(word) {
  if (!('speechSynthesis' in window)) return;
  const speech=new SpeechSynthesisUtterance(word);
  speech.lang='zh-TW'; speech.rate=.78;
  speechSynthesis.cancel(); speechSynthesis.speak(speech);
}
function feedback(ok,message,attempt="") {
  if (solved) return;
  $('feedback').textContent=message;
  $('feedback').className=ok?'good':'wrong';
  tone(ok);
  if (!ok) {
    missed=true;
    const entry=mistakes.find(item=>item.step===step);
    if(entry) entry.attempts.push(attempt||message);
    else mistakes.push({step,prompt:$('prompt').textContent,answer:expectedAnswer,attempts:[attempt||message]});
    return;
  }
  if (!missed) {
    firstTry++;
    recordPiggyBankAnswer(linkedRound, active, step);
  }
  solved=true; stars++;
  $('score').textContent='⭐ '+stars;
  $('bar').value=stars;
  advanceTimer=setTimeout(advance,1000);
  celebrate('⭐ ✨');
}
function pad(parent,model,complete) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=460;
  canvas.setAttribute('aria-label','手寫田字格');
  parent.append(canvas);
  const ctx=canvas.getContext('2d');
  let drawing=false, ink=false, pointer=null;
  const point=event=>{
    const box=canvas.getBoundingClientRect();
    return [(event.clientX-box.left)*460/box.width,(event.clientY-box.top)*460/box.height];
  };
  const controls=document.createElement('div'); controls.className='row'; parent.append(controls);
  const done=complete ? button('我核對好了',()=>complete(),controls,'primary') : null;
  const reveal=button('看範字',()=>{
    sample.hidden=false;
    if(done) done.hidden=false;
  },controls);
  const sample=document.createElement('p');
  sample.hidden=true; sample.textContent='範字　'+model; sample.style.fontSize='30px'; parent.append(sample);
  if(done) done.hidden=true;
  button('擦掉重寫',()=>{
    ctx.clearRect(0,0,460,460); ink=false;
    if(done) {done.hidden=true; sample.hidden=true; reveal.disabled=true;}
  },controls);
  if(done) reveal.disabled=true;
  canvas.onpointerdown=event=>{
    if(drawing) return;
    pointer=event.pointerId; drawing=true;
    canvas.setPointerCapture(pointer);
    ctx.beginPath(); ctx.moveTo(...point(event));
  };
  canvas.onpointermove=event=>{
    if(!drawing || event.pointerId!==pointer) return;
    ctx.lineWidth=12; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.strokeStyle='#252554';
    ctx.lineTo(...point(event)); ctx.stroke();
    ink=true;
    if(ink) reveal.disabled=false;
  };
  canvas.onpointerup=canvas.onpointercancel=event=>{if(event.pointerId===pointer) drawing=false;};
}
function strokeData(char) { return taiwanStrokes[char] || supplementalStrokes[char]; }
function strokePad(parent,char,complete,position) {
  const model=strokeData(char).medians.map(stroke=>stroke.map(([x,y])=>[x/10.24,(900-y)/10.24]));
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=400;
  canvas.setAttribute('aria-label','筆順練習田字格');
  parent.append(canvas);
  const ctx=canvas.getContext('2d');
  ctx.scale(4,4);
  let accepted=[], trace=[], pointer=null, hint=false;
  const counter=document.createElement('p');
  parent.append(counter);
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function line(points,color,width) {
    if(!points.length) return;
    ctx.beginPath(); ctx.moveTo(...points[0]);
    points.slice(1).forEach(point=>ctx.lineTo(...point));
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke();
  }
  function paint() {
    ctx.clearRect(0,0,100,100);
    if(hint && model[accepted.length]) {
      const guide=nextGuide();
      line(guide,'#9faaf1',3);
      ctx.beginPath(); ctx.arc(...guide[0],2.6,0,Math.PI*2);ctx.fillStyle='#4238b3';ctx.fill();
    }
    accepted.forEach(stroke=>line(stroke,'#252554',2.6));
    line(trace,'#252554',2.6);
    counter.textContent=accepted.length+' / '+model.length+' 筆';
  }
  function sample(points) {
    const lengths=[0];
    points.slice(1).forEach((point,i)=>lengths.push(lengths[i]+distance(points[i],point)));
    const total=lengths.at(-1);
    return Array.from({length:9},(_,i)=>{
      const offset=total*i/8;
      let j=1;
      while(j<lengths.length-1 && lengths[j]<offset) j++;
      const fraction=(offset-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
      return points[j-1].map((n,k)=>n+(points[j][k]-n)*fraction);
    });
  }
  function point(event) {
    const bounds=canvas.getBoundingClientRect();
    return [(event.clientX-bounds.left-canvas.clientLeft)*100/canvas.clientWidth,
      (event.clientY-bounds.top-canvas.clientTop)*100/canvas.clientHeight];
  }
  const references=model.map(sample);
  const center=points=>[0,1].map(axis=>points.reduce((sum,point)=>sum+point[axis],0)/points.length);

  // Align the whole character with one translation and uniform scale.
  function fit(strokes) {
    if(!strokes.length) return point=>point;
    const expected=references.slice(0,strokes.length).flat();
    const written=strokes.flat();
    const origin=center(expected), target=center(written);
    let variance=0, covariance=0;
    expected.forEach((point,i)=>{
      for(let axis=0;axis<2;axis++) {
        const delta=point[axis]-origin[axis];
        variance+=delta*delta;
        covariance+=delta*(written[i][axis]-target[axis]);
      }
    });
    const scale=Math.max(.5,Math.min(1.6,variance ? covariance/variance : 1));
    return point=>point.map((value,axis)=>target[axis]+scale*(value-origin[axis]));
  }
  function nextGuide() {
    const align=fit(accepted.map(sample));
    if(char!=='叮' || accepted.length!==2) return model[accepted.length].map(align);
    // Preserve the guide that closes the bottom of the child's mouth radical.
    return model[2].map((point,i,guide)=>{
      const t=i/(guide.length-1);
      return align(point).map((value,axis)=>{
        const left=accepted[0].at(-1)[axis]-align(model[0].at(-1))[axis];
        const right=accepted[1].at(-1)[axis]-align(model[1].at(-1))[axis];
        return value+left*(1-t)+right*t;
      });
    });
  }
  function strokeError(actual,reference) {
    const actualCenter=center(actual), referenceCenter=center(reference);
    const spread=(points,mid)=>Math.hypot(...points.map(point=>distance(point,mid)));
    const scale=spread(actual,actualCenter)/(spread(reference,referenceCenter)||1);
    const aligned=actual.map(point=>point.map((value,axis)=>
      (value-actualCenter[axis])/(scale||1)+referenceCenter[axis]));
    const errors=aligned.map((point,i)=>distance(point,reference[i]));
    const forward=distance(aligned[0],reference[0])+distance(aligned.at(-1),reference.at(-1));
    const reverse=distance(aligned[0],reference.at(-1))+distance(aligned.at(-1),reference[0]);
    return {scale, reversed:forward>reverse+2,
      mean:errors.reduce((sum,error)=>sum+error,0)/errors.length, max:Math.max(...errors)};
  }
  function begin(id,event) {
    if(solved || accepted.length===model.length || pointer!==null || !canvas.clientWidth) return false;
    pointer=id;
    canvas.classList.add("writing-ready");
    trace=[point(event)];
    paint();
    return true;
  }
  function move(id,event) {
    if(id!==pointer) return;
    trace.push(point(event)); paint();
  }
  function cancel(id) {
    if(id!==pointer) return;
    pointer=null; trace=[]; paint();
  }
  function finish(id,event) {
    if(id!==pointer) return;
    pointer=null; trace.push(point(event));
    // A tap readies the pad without submitting a stroke or losing the score.
    if(trace.every(samplePoint=>distance(samplePoint,trace[0])<1)) {
      trace=[]; paint();
      return;
    }
    const index=accepted.length;
    const actual=sample(trace), previous=accepted.map(sample);
    const shape=strokeError(actual,references[index]);
    const shapeMatches=shape.scale>=.28 && !shape.reversed && shape.mean<=10 && shape.max<=21;
    const proposed=[...previous,actual];
    const align=fit(proposed);
    const writtenCenters=proposed.map(center);
    const expectedCenters=references.map(center);
    const followsStructure=writtenCenters.every((mid,i)=>
      distance(mid,align(expectedCenters[i]))<=27);
    // Compare look-alike strokes against the alignment established before this attempt.
    const previousFit=fit(previous);
    const writtenCenter=writtenCenters[index];
    const expectedGap=distance(writtenCenter,center(nextGuide()));
    const outOfOrder=index>0 && references.some((reference,i)=>{
      if(i===index) return false;
      const other=strokeError(actual,reference);
      const otherGap=distance(writtenCenter,previousFit(expectedCenters[i]));
      return !other.reversed && other.mean<=10 && otherGap<=10 && expectedGap>=24 &&
        other.mean+otherGap+14<shape.mean+expectedGap;
    });
    const ok=shapeMatches && followsStructure && !outOfOrder;
    if(ok) {
      accepted.push(trace); hint=false;
      if(accepted.length===model.length) complete();
      else $('feedback').textContent='這一筆對了，繼續寫。';
    } else {
      const reason=outOfOrder?'順序不符':shape.reversed?'方向不符':!shapeMatches?'筆形不符':'與前面筆畫的相對位置不符';
      const error='第 '+(index+1)+' 筆'+reason;
      const message=error+'。再試一次。';
      if(shapeMatches && !outOfOrder) {
        $('feedback').textContent=message;
        $('feedback').className='';
      } else {
        feedback(false,message,position ? '第 '+position+' 字・'+error : error);
      }
      hint=true;
    }
    trace=[]; paint();
  }
  canvas.onpointerdown=event=>{
    if(!event.isPrimary || event.button!==0) return;
    if(pointer!==null) cancel(pointer);
    if(begin(event.pointerId,event)) {
      event.preventDefault();
      try { canvas.setPointerCapture(event.pointerId); } catch {}
    }
  };
  canvas.onpointermove=event=>move(event.pointerId,event);
  canvas.onpointerup=event=>finish(event.pointerId,event);
  canvas.onpointercancel=canvas.onlostpointercapture=event=>cancel(event.pointerId);
  const controls=document.createElement('div');
  controls.className='row'; parent.append(controls);
  button('提示下一筆',()=>{if(!solved){hint=true;paint();}},controls);
  button('擦掉重寫',()=>{if(!solved){pointer=null;accepted=[];trace=[];hint=false;paint();}},controls);
  paint();
}
function typed(parent,expected,placeholder) {
  expectedAnswer=expected[0];
  const form=document.createElement('form');
  const field=document.createElement('input');
  field.placeholder=placeholder;
  field.setAttribute('aria-label',placeholder);
  const hint=document.createElement('small');
  const length=Math.max(...expected.map(answer=>[...answer].length));
  hint.textContent='輸入 '+length+' 個字後自動判分';
  form.append(field,hint);
  parent.append(form);
  let timer, composing=false, last='';
  function check() {
    clearTimeout(timer);
    if(composing || solved || !field.isConnected) return;
    const answer=field.value.trim().normalize('NFKC');
    if(!answer || answer===last) return;
    last=answer;
    const ok=expected.includes(answer);
    feedback(ok,ok?'答對了！':'再想一想，試一次。',answer);
    if(ok) field.readOnly=true;
  }
  function schedule() {
    clearTimeout(timer);
    if(!composing && [...field.value.trim()].length>=length) timer=setTimeout(check,450);
    else if(!composing) last='';
  }
  field.oncompositionstart=()=>{composing=true;clearTimeout(timer);};
  field.oncompositionend=()=>{composing=false;schedule();};
  field.oninput=schedule;
  field.onblur=()=>{if([...field.value.trim()].length>=length) check();};
  form.onsubmit=event=>{event.preventDefault();check();};
}
function blanks(answer) {
  return [...answer].map(()=> '＿').join(' ');
}
function cloze(kind,text,answer,instruction) {
  const where=text.indexOf(answer);
  const display=where<0 ? blanks(answer) : text.slice(0,where)+blanks(answer)+text.slice(where+answer.length);
  return {kind,display,answer,voice:instruction ? instruction+'。'+text+'。' : text};
}
// 每課維持後端核定題數。替換部分延伸題，不減少生字聽寫。
const sentenceStrips = {
  1:[
    ['小船|向前|走','小魚|游到|船下'],
    ['妹妹|張開|雙手','弟弟|留下了|一個手印'],
    ['我們|一起|吹泡泡','泡泡|飛到|天上'],
    ['爸爸|向朋友|打招呼','我|想和你|做朋友'],
    ['這個星球|有|一條河流','外星人|住在|哪裡'],
    ['小金魚|搖著|尾巴','兩條金魚|都在|吐泡泡'],
    ['爸爸|貼上|紅春聯','我們|把福字|貼在門上']
  ],
  5:[
    ['大家|一起募集|防蚊用的蚊帳','同學們|把書|捐贈給圖書館'],
    ['攝影師|拍攝了|壯麗的山巒','遠方的山巒|籠罩在|雲霧中'],
    ['攀岩繩|必須|十分堅韌','這面岩壁|比想像中|更陡峭'],
    ['雨水|滋潤了|乾燥的土地','這件陶器的造型|雖然樸實|卻很耐看'],
    ['這家公司|決定註冊|新的商標','優良的服務|能為企業|建立商譽'],
    ['插畫家|用細膩的筆觸|描繪人物','有趣的劇情|讓觀眾|笑個不停'],
    ['我們|先釐清|事情的脈絡','妹妹|做了一張|精緻的卡片'],
    ['妹妹|終於|康復了','她|勇敢地面對|種種威脅'],
    ['每天跑步|可以鍛鍊|我們的體力','這段山路|比平地的道路|更加崎嶇'],
    ['爺爺|吟唱著|熟悉的詩句','他|喜歡山裡|恬淡的生活'],
    ['大家|為迷路的登山客|祈禱','這道疤痕|讓他想起|童年的往事'],
    ['船員|把木頭|綁成木筏','小船|在退潮時|擱淺了']
  ]
};
const patterns = [
  ['上下 → 上上下下，大小 → 大大＿＿','小小'],
  ['我在招手，妹妹也在招手。我在笑，妹妹＿在笑。','也'],
  ['一朵一朵的花，一個一個的＿＿。（吹出來的圓球）','泡泡'],
  ['點頭 → 點點頭，招手 → ＿招手','招'],
  ['我住在這裡。你住在＿裡？（問地方）','哪'],
  ['一條魚 → 兩條魚，一句話 → ＿句話','兩'],
  ['好 → 好不好，來 → 來＿來','不']
];
function addExamPractice(index,extrasForLesson,words) {
  const choices=sentenceStrips[grade][index];
  if(!choices) return;
  const parts=shuffle([...choices])[0].split('|');
  const answer=parts.join('');
  const tiles=shuffle([...parts]);
  if(tiles.join('')===answer) tiles.push(tiles.shift());
  const display='依序點詞卡，排成一句話。';
  extrasForLesson[1]={kind:'排排看',display,tiles,answer,voice:display+tiles.join('，')};
  const candidates=words.split(/\s+/).filter(w=>w.length===2 && [...w].every(strokeData));
  if(candidates.length) {
    const word=shuffle(candidates)[0];
    const missing=Math.random()<0.5?0:1;
    extrasForLesson[0]=cloze('聽音組詞',word,word[missing],'聽一聽，寫出缺少的字');
  }
  if(grade===1) {
    const [text,solution]=patterns[index];
    extrasForLesson[2]={kind:'照樣寫',display:text,answer:solution,
      voice:'照樣寫。'+text.replace('→','變成').replace(/＿+/g,'空格')};
  }
}
function orderSentence(box,q) {
  const line=document.createElement('p');
  line.setAttribute('aria-live','polite');
  const row=document.createElement('div');
  row.className='row';
  box.append(line,row);
  const selected=[];
  function update() {
    line.textContent=selected.map(b=>b.textContent).join('')+' □'.repeat(q.tiles.length-selected.length);
    undo.disabled=!selected.length || solved;
    submit.disabled=selected.length!==q.tiles.length || solved;
  }
  for(const word of q.tiles) {
    const tile=button(word,()=>{
      if(solved || tile.disabled) return;
      selected.push(tile);
      tile.disabled=true;
      update();
    },row);
  }
  const undo=button('退一格',()=>{
    if(solved || !selected.length) return;
    selected.pop().disabled=false;
    update();
  },box);
  const submit=button('確定',()=>{
    if(solved || selected.length!==q.tiles.length) return;
    const attempt=selected.map(b=>b.textContent).join('');
    const ok=attempt===q.answer;
    feedback(ok,ok?'答對了！':'再排一次，想想誰做了什麼。',attempt);
    if(!ok) selected.splice(0).forEach(b=>b.disabled=false);
    update();
  },box,'primary');
  update();
}
// 每課三個題型各用一格部首題，保留全課生字和後端題號範圍。
const lastFiveVariants=new Map();
function mixFiveSkills(index,ordered) {
  const bank=fiveSkills[index];
  const previous=lastFiveVariants.get(index);
  const variants=previous ? previous.map(n=>1-n) : [0,0,0].map(()=>Math.floor(Math.random()*2));
  lastFiveVariants.set(index,variants);
  const [display,answer,...others]=bank[variants[0]];
  const [line,correction]=bank[2+variants[1]];
  const [char,wordA,soundA,wordB,soundB]=bank[4];
  const second=variants[2];
  const tasks=shuffle([
    {kind:'課文理解',display,answer,choices:shuffle([answer,...others]),voice:display},
    {kind:'形近字改錯',display:'寫出【 】裡應該用的字。'+line,answer:correction,voice:'請改正括號裡的錯字。'},
    {kind:'多音字',display:'「'+(second?wordB:wordA)+'」的「'+char+'」怎麼讀？',
      answer:second?soundB:soundA,choices:shuffle([soundA,soundB]),voice:'請選出這個字在詞語中的讀音。'}
  ]);
  [3,13,25].forEach((slot,i)=>{
    if(ordered[slot]?.kind==='寫部首') ordered[slot]=tasks[i];
  });
}
function chooseAnswer(box,q) {
  const options=document.createElement('div');
  options.className='quiz-options';
  box.append(options);
  for(const option of q.choices) {
    const choice=button(option,()=>{
      if(solved || choice.disabled) return;
      const ok=option===q.answer;
      choice.disabled=true;
      if(ok) {
        choice.classList.add('active');
        for(const item of options.children) item.disabled=true;
      }
      feedback(ok,ok?'答對了！':'再想想，換一個答案。',option);
    },options);
  }
}
function makeQuestions(index) {
  const [,chars,words,profile,customRadicals]=currentLessons()[index];
  const [representative,,radical,strokes,word,sentence]=profile.split('|');
  const [countChar,countAnswer]=(grade===1 ? structurePractice[index]?.slice(2) : null)||[representative,strokes];
  const unique=[...new Set(chars)];
  const writing=shuffle(unique.map(char=>{
    const context=(grade===5 ? gradeFive[index][1].split(' ').find(item=>item.startsWith(char+':'))?.split(':')[1] : contexts[index]?.[[...chars].indexOf(char)]) ||
      [word,...words.split(/\s+/)].find(value=>value.includes(char)) || char;
    return {...cloze('聽寫補字',context,char),target:char};
  }));
  const rotation=Math.floor(writing.length/2);
  const targets=writing.map(q=>q.target);
  const ordered=[];
  writing.forEach((q,i)=>{
    ordered.push(q);
    const char=targets[(i+rotation)%targets.length];
    const answer=customRadicals?.[char] || (grade===1 && index>=lessons.length && char===representative ? radical : dictionaryRadicals[char]);
    if(answer) ordered.push({kind:'寫部首',target:char,display:'「'+char+'」的部首是 '+blanks(answer),answer,voice:char+'的部首是什麼？'});
  });
  if(grade===5) mixFiveSkills(index,ordered);
  const extrasForLesson=[];
  const pairs=[[word,sentence]];
  const secondPair=grade===5 ? gradeFive[index].slice(4) : languagePractice[index];
  if(secondPair) pairs.push(secondPair);
  pairs.forEach(([phrase,example])=>{
    const [first,...rest]=phrase;
    const missing=rest.join('');
    extrasForLesson.push({kind:'造詞・補完整詞語',display:first+blanks(missing),answer:missing,voice:phrase});
    if(example.includes(phrase)) {
      extrasForLesson.push(cloze('造句・補完整句子',example,phrase,'聽句子，寫出底線缺少的詞語'));
    }
  });
  addExamPractice(index,extrasForLesson,words);
  const earliest=Math.min(5,ordered.length);
  extrasForLesson.forEach((item,i)=>{
    const slot=Math.min(ordered.length,earliest+i*6);
    ordered.splice(slot,0,item);
  });
  const countPrompt='「'+countChar+'」一共幾畫？';
  ordered.splice(Math.min(8,ordered.length),0,{kind:'數筆畫',display:countPrompt+' '+blanks(countAnswer),answer:countAnswer,voice:countPrompt,numeric:true});
  while(ordered.length<10) ordered.push(cloze('聽寫詞語',word,word));
  return ordered;
}
function render(focus=false,readAloud=false) {
  const [title]=currentLessons()[active];
  const total=questions.length;
  const box=$('answer'), prompt=$('prompt');
  box.replaceChildren();
  $('feedback').textContent=''; $('feedback').className='';
  $('score').textContent='⭐ '+stars; $('bar').value=stars;
  missed=false; solved=false;
  const q=questions[step];
  if(q) {
    $('kind').textContent=(step+1)+' / '+total+'　'+q.kind;
    prompt.textContent=q.display;
    expectedAnswer=q.answer;
    button('🔈 聽題目',()=>speak(q.voice),box);
    if(q.choices) {
      chooseAnswer(box,q);
    } else if(q.tiles) {
      orderSentence(box,q);
    } else if(q.numeric) {
      typed(box,[q.answer],'輸入總筆畫');
      box.querySelector('input').inputMode='numeric';
    } else if([...q.answer].every(strokeData)) {
      const instruction=document.createElement('p');
      instruction.textContent='用手指一筆一筆寫。';
      box.append(instruction);
      const writing=document.createElement('div');
      box.append(writing);
      const chars=[...q.answer];
      let index=0;
      function writeCharacter() {
        writing.replaceChildren();
        if(chars.length>1) {
          const position=document.createElement('p');
          position.textContent='寫第 '+(index+1)+' / '+chars.length+' 個字';
          writing.append(position);
        }
        strokePad(writing,chars[index],()=>{
          index++;
          if(index===chars.length) feedback(true,'答對了！');
          else {
            $('feedback').textContent='這個字寫對了！';
            $('feedback').className='good';
            writeCharacter();
          }
        },chars.length>1?index+1:0);
      }
      writeCharacter();
    } else {
      typed(box,[q.answer],'用中文手寫鍵盤寫答案');
    }
    if(readAloud) speak(q.voice);
  } else {
    $('kind').textContent=title+'・完成';
    prompt.textContent='🎉 完成這一關！';
    const result=document.createElement('p');
    result.textContent=Math.round(firstTry*100/total)+' 分｜首次答對 '+firstTry+' / '+total;
    box.append(result);
    const review=document.createElement('h3');
    review.textContent='錯題回顧';
    box.append(review);
    const list=document.createElement('ol');
    mistakes.forEach(item=>{
      const row=document.createElement('li');
      row.textContent='第 '+(item.step+1)+' 題　'+item.prompt+'｜你的作答：'+[...new Set(item.attempts)].join('、')+'｜正解：'+item.answer;
      list.append(row);
    });
    if(mistakes.length) box.append(list);
    else {
      const perfect=document.createElement('p');
      perfect.textContent='每一題都一次答對！';
      box.append(perfect);
    }

    const bonusChar=grade===5 ? gradeFive[active][6] : languagePractice[active]?.[2];
    if(bonusChar) {
      const char=bonusChar;
      const bonus=document.createElement('p');
      bonus.textContent='口說加碼：用「'+char+'」自己造一個詞，再用這個詞說一句話。';
      box.append(bonus);
      button('🔈 聽口說任務',()=>speak(bonus.textContent),box);
    }
    button('再玩一次',()=>start(active),box,'primary');
  }
  if(focus) prompt.focus();
}
function start(index,focus=true) {
  clearTimeout(advanceTimer);
  window.speechSynthesis?.cancel();
  linkedRound=null;
  questions=[];
  $('quiz').hidden=true;
  $('answer').replaceChildren();
  $('prompt').textContent='';
  $('feedback').textContent='';
  $('review').hidden=false;
  active=index; step=0; stars=0; firstTry=0; mistakes=[]; round++;
  $('tabs').replaceChildren();
  const all=currentLessons();
  all.forEach(([title],i)=>{
    const tab=button((grade===5 || i<lessons.length)?(i+1)+'・'+title:title,()=>start(i),$('tabs'),i===index?'active':'');
    tab.setAttribute('aria-pressed',String(i===index));
  });
  $('letters').replaceChildren(); $('practice').replaceChildren();
  const [,chars,words]=all[index];
  $('reviewTitle').textContent=all[index][0]+'・本課生字';
  [...new Set(chars)].forEach(char=>button(char,()=>{
    speak(char);
    const practice=$('practice'); practice.replaceChildren();
    const title=document.createElement('h3'); title.textContent='練習寫「'+char+'」'; practice.append(title);
    pad(practice,char);
  },$('letters')));
  $('words').textContent=words.split(/\s+/).filter(Boolean).join('　');
  if(focus) $('reviewTitle').focus();
}
$('beginQuiz').onclick=()=>{
  if($('review').hidden) return;
  questions=makeQuestions(active);
  linkedRound=newPiggyRound();
  $('review').hidden=true;
  $('practice').replaceChildren();
  $('letters').replaceChildren();
  $('words').textContent='';
  $('bar').max=questions.length;
  $('quiz').hidden=false;
  render(true,true);
};
function showGrades() {
  $('grades').replaceChildren();
  const visibleGrades=grades.filter(entry=>grade===5 ? entry.grade===5 && entry.edition===gradeFiveEdition : (entry.grade||1)===1);
  if(!visibleGrades.length) $('grades').textContent='還沒有成績。';
  for(const grade of visibleGrades) {
    const line=document.createElement('li');
    const date=new Date(grade.time).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'});
    line.textContent=date+'｜'+grade.title+'｜'+grade.score+' 分';
    $('grades').append(line);
  }
}
function advance() {
  const total=questions.length;
  if(!solved || step>=total) return;
  step++;
  if(step===total) {
    const title=currentLessons()[active][0];
    grades.unshift({title,grade,edition:grade===5?gradeFiveEdition:'nan115',score:Math.round(firstTry*100/total),time:new Date().toISOString()});
    try { localStorage.setItem(gradeKey,JSON.stringify(grades)); }
    catch { $('gradeStatus').textContent='瀏覽器無法儲存，這筆成績只會顯示到頁面關閉。'; }
    showGrades();
  }
  render(true,true);
}
$('sound').onclick=()=>{
  muted=!muted;
  $('sound').setAttribute('aria-pressed',String(!muted));
  $('sound').textContent=muted?'🔇 音效':'🔊 音效';
  if(!muted) tone(true);
};
$('add').onsubmit=event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const values=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
  const {title,chars,words,char,reading,radical,strokes,word,sentence}=values;
  const characters=chars.replace(/[\s、，,]/g,'');
  if(!title || !/^\p{Script=Han}+$/u.test(characters) || !characters.includes(char) || !/^\p{Script=Han}$/u.test(char) || !reading || !radical || !word.includes(char) || word===char || !sentence.includes(word) || Object.values(values).some(value=>value.includes('|'))) {
    $('addStatus').textContent='請確認生字是國字，造詞含有綜合題生字，造句含有所填詞語。'; return;
  }
  const customRadicals=Object.fromEntries(values.radicals.split(/[\s、，,]+/).filter(Boolean).map(pair=>pair.split(/[=＝]/)));
  if(Object.entries(customRadicals).some(([key,value])=>![...characters].includes(key) || !/^\p{Script=Han}$/u.test(value||''))) {
    $('addStatus').textContent='自訂部首請用「字=部首」，多組用空格分開。'; return;
  }
  const missing=[...new Set(characters)].filter(value=>value!==char && !customRadicals[value] && !dictionaryRadicals[value]);
  if(missing.length) {
    $('addStatus').textContent='請補上這些生字的部首：'+missing.join('、'); return;
  }
  const updated=[...extras,[title,characters,words,[char,reading,radical,strokes,word,sentence].join('|'),customRadicals]];
  try { localStorage.setItem(storageKey,JSON.stringify(updated)); }
  catch { $('addStatus').textContent='這個瀏覽器目前無法儲存課程。'; return; }
  extras=updated; form.reset(); $('addStatus').textContent='已新增「'+title+'」。'; start(lessons.length+extras.length-1);
};
function switchGrade(nextGrade,focus=true) {
  if(embeddedGrade && embeddedGrade!==nextGrade) return;
  if(grade===nextGrade) return;
  grade=nextGrade;
  $('gradeOne').setAttribute('aria-pressed',String(grade===1));
  $('gradeFive').setAttribute('aria-pressed',String(grade===5));
  $('gradeOne').classList.toggle('active',grade===1);
  $('gradeFive').classList.toggle('active',grade===5);
  $('gradeNote').textContent=grade===5?'115 學年度・康軒版・五年級上學期':'115 學年度・南一版・一年級上學期';
  $('parentZone').hidden=grade===5;
  showGrades();
  start(0,focus);
  refreshPiggyBank();
}
$('gradeOne').onclick=()=>switchGrade(1);
$('gradeFive').onclick=()=>switchGrade(5);
$('gradeSelector').hidden=!!embeddedGrade;
if(embeddedGrade===5 && grade!==5) switchGrade(5,false);
showGrades();
start(0,false);
startPiggyBank();

// Let the restaurant page own vertical scrolling on mobile. The quiz keeps its
// existing position in the page as its contents change between questions.
if (embeddedGrade && window.frameElement) {
  const quizFrame = window.frameElement;
  const quizContent = document.querySelector('main');
  const resizeQuizFrame = () => {
    const height = Math.ceil(quizContent.getBoundingClientRect().height);
    if (height > 0 && quizFrame.style.height !== height + 'px') {
      quizFrame.style.height = height + 'px';
    }
  };
  new ResizeObserver(resizeQuizFrame).observe(quizContent);
  resizeQuizFrame();
}

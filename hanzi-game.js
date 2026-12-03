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
const gradeFiveMenuKey='hanzi-forest-restaurant-grade5-kan115-v1';
const gradeFiveEdition='kan115';
let fiveMenus={};
try { fiveMenus=JSON.parse(localStorage.getItem(gradeFiveMenuKey)||'{}')||{}; } catch {}
const currentMenus=()=>grade===5 ? fiveMenus : menus;
let questions = [];
let advanceTimer;
let servedThisRound=false;
let round=0;
let linkedRound=null;
const restaurantKey='hanzi-forest-restaurant-v1';
let menus={};
try { menus=JSON.parse(localStorage.getItem(restaurantKey)||'{}')||{}; } catch {}
const menu=[
  ['🐰','小白兔','🥕','紅蘿蔔鬆餅'],
  ['🐿️','小松鼠','🌰','栗子飯糰'],
  ['🦔','小刺蝟','🍎','蘋果派'],
  ['🐻','小熊','🫐','藍莓麵包'],
  ['🦊','小狐狸','🍓','草莓蛋糕'],
  ['🦦','小水獺','🌽','玉米濃湯'],
  ['🦌','小鹿','🍄','蘑菇燉飯']
];
function dishForLesson() { return menu[active % menu.length]; }
function updateRestaurant() {
  const [icon,guest,food,dish]=dishForLesson();
  $('guest').textContent=icon+' '+guest+'想吃'+dish;
  $('basket').textContent=food+' 食材 '+stars;
  const album=$('menuAlbum');
  album.replaceChildren();
  menu.forEach(([animal,name,ingredient,meal],index)=>{
    const item=document.createElement('li');
    item.textContent=currentMenus()[index] ? animal+' '+meal+' × '+currentMenus()[index] : '🔒 '+name+'的餐點';
    album.append(item);
  });
}
function showServing(parent) {
  const [icon,guest,food,dish]=dishForLesson();
  const card=document.createElement('aside');
  card.className='restaurant';
  const title=document.createElement('h3');
  title.textContent='🍽️ 森林餐廳';
  const note=document.createElement('p');
  note.setAttribute('role','status');
  note.textContent='把 '+stars+' 份'+food+'食材做成'+dish+'，請'+guest+'吃飯。';
  card.append(title,note);
  const resultRound=round;
  const serve=button('端上餐點',()=>{
    if(servedThisRound || round!==resultRound || step!==questions.length) return;
    servedThisRound=true;
    const key=active%menu.length;
    const album=currentMenus();
    album[key]=(album[key]||0)+1;
    let saved=true;
    try { localStorage.setItem(grade===5?gradeFiveMenuKey:restaurantKey,JSON.stringify(album)); } catch { saved=false; }
    note.textContent=icon+' 吃飽了！'+dish+(saved?'已收進餐點圖鑑。':'已加入本次的餐點圖鑑。');
    serve.hidden=true;
    updateRestaurant();
    celebrate(icon+' 🍽️ 💛');
    tone(true);
  },card,'primary');
  parent.append(card);
}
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
  if (!missed) firstTry++;
  solved=true; stars++;
  $('score').textContent='⭐ '+stars;
  $('bar').value=stars;
  advanceTimer=setTimeout(advance,1000);
  updateRestaurant();
  const [animal,,ingredient]=dishForLesson();
  celebrate(animal+' '+ingredient+' ✨');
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
  function nextGuide() {
    const guide=model[accepted.length];
    if(char!=='叮' || accepted.length!==2) return guide;
    // Close the mouth radical at the ends of the child's two vertical strokes.
    return guide.map((_,i)=>{
      const t=i/(guide.length-1);
      return [0,1].map(axis=>{
        const left=accepted[0].at(-1)[axis]-model[0].at(-1)[axis];
        const right=accepted[1].at(-1)[axis]-model[1].at(-1)[axis];
        return guide[i][axis]+Math.max(-30,Math.min(30,left*(1-t)+right*t));
      });
    });
  }
  function begin(id,event) {
    if(solved || accepted.length===model.length || pointer!==null || !canvas.clientWidth) return false;
    pointer=id;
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
    const guide=nextGuide();
    const actual=sample(trace), reference=sample(guide);
    // Measure placement separately so an offset does not distort the shape or direction score.
    const shift=[0,1].map(axis=>actual.reduce((sum,point,i)=>sum+point[axis]-reference[i][axis],0)/actual.length);
    const aligned=actual.map(([x,y])=>[x-shift[0],y-shift[1]]);
    const errors=aligned.map((point,i)=>distance(point,reference[i]));
    const direction=distance(aligned[0],reference[0])+distance(aligned.at(-1),reference.at(-1));
    const reversed=distance(aligned[0],reference.at(-1))+distance(aligned.at(-1),reference[0]);
    const ok=Math.hypot(...shift)<=22 &&
      errors.reduce((sum,error)=>sum+error,0)/errors.length<=10 &&
      Math.max(...errors)<=21 && direction<=reversed+2 &&
      distance(trace[0],trace.at(-1))>=distance(guide[0],guide.at(-1))*.42;
    if(ok) {
      accepted.push(trace); hint=false;
      if(accepted.length===model.length) complete();
      else $('feedback').textContent='這一筆對了，繼續寫。';
    } else {
      const error='第 '+(accepted.length+1)+' 筆'+(direction>reversed+2?'方向不符':'順序、位置或筆形不符');
      feedback(false,error+'。從藍點開始再寫一次。',position ? '第 '+position+' 字・'+error : error);
      hint=true;
    }
    trace=[]; paint();
  }
  // Use native touch events for touch input, including inside mobile Safari iframes.
  const hasTouch='ontouchstart' in window;
  if(hasTouch) {
    canvas.addEventListener('touchstart',event=>{
      const touch=event.changedTouches[0];
      if(touch && begin('touch:'+touch.identifier,touch)) event.preventDefault();
    },{passive:false});
    for(const [type,handler] of [['touchmove',move],['touchend',finish],['touchcancel',cancel]]) {
      canvas.addEventListener(type,event=>{
        const touch=Array.from(event.changedTouches).find(item=>'touch:'+item.identifier===pointer);
        if(!touch) return;
        event.preventDefault();
        handler('touch:'+touch.identifier,touch);
      },{passive:false});
    }
  }
  canvas.onpointerdown=event=>{
    if(hasTouch && event.pointerType==='touch') return;
    if(begin(event.pointerId,event)) {
      try { canvas.setPointerCapture(event.pointerId); } catch {}
    }
  };
  canvas.onpointermove=event=>move(event.pointerId,event);
  canvas.onpointerup=event=>finish(event.pointerId,event);
  canvas.onpointercancel=canvas.onlostpointercapture=event=>cancel(event.pointerId);
  const controls=document.createElement('div');
  controls.className='row'; parent.append(controls);
  button('提示下一筆',()=>{if(!solved){hint=true;paint();}},controls);
  button('擦掉重寫',()=>{if(!solved && pointer===null){accepted=[];trace=[];hint=false;paint();}},controls);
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
    if(q.numeric) {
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
    showServing(box);
    showForestCoinReward(box,linkedRound);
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
  linkedRound=coinLink?.grade===grade ? coinLink : null;
  active=index; step=0; stars=0; firstTry=0; mistakes=[]; servedThisRound=false; round++;
  updateRestaurant();
  $('tabs').replaceChildren();
  const all=currentLessons();
  all.forEach(([title],i)=>{
    const tab=button((grade===5 || i<lessons.length)?(i+1)+'・'+title:title,()=>start(i),$('tabs'),i===index?'active':'');
    tab.setAttribute('aria-pressed',String(i===index));
  });
  $('letters').replaceChildren(); $('practice').replaceChildren();
  const [,chars,words]=all[index];
  clearTimeout(advanceTimer);
  questions=makeQuestions(index);
  $('bar').max=questions.length;
  [...new Set(chars)].forEach(char=>button(char,()=>{
    speak(char);
    const practice=$('practice'); practice.replaceChildren();
    const title=document.createElement('h3'); title.textContent='練習寫「'+char+'」'; practice.append(title);
    pad(practice,char);
  },$('letters')));
  $('words').textContent=words.split(/\s+/).filter(Boolean).join('　');
  render(focus,focus);
}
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
  if((embeddedGrade && embeddedGrade!==nextGrade) || (coinLink && coinLink.grade!==nextGrade)) return;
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
}
$('gradeOne').onclick=()=>switchGrade(1);
$('gradeFive').onclick=()=>switchGrade(5);
$('gradeSelector').hidden=!!embeddedGrade;
setupForestCoinLink();
if(embeddedGrade===5 && grade!==5) switchGrade(5,false);
showGrades();
start(0,false);

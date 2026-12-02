const forestCoinEndpoint = 'https://script.google.com/macros/s/AKfycbwuFQMVeL4SP46EGPCHMhnVuYeeU4b-Q1RFQmSWQB8LWhHYH2KzC6Wr4K7vX6Jwx0Jb/exec';
const coinSessionKey='hanzi-forest-code-v1';
let coinLink=null;
try {
  const saved=JSON.parse(sessionStorage.getItem(coinSessionKey));
  if(saved && [1,5].includes(saved.grade) && /^[A-F0-9]{16}$/.test(saved.code)) coinLink=saved;
} catch {}
async function forestCoinRequest(request) {
  const response=await fetch(forestCoinEndpoint,{
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=UTF-8'},
    body:JSON.stringify(request),
    signal:AbortSignal.timeout(18000)
  });
  if(!response.ok) throw Error('森林餐館暫時無法連線');
  return response.json();
}
function forestCoinRefresh() {
  const status=$('coinLinkStatus');
  status.textContent=coinLink ? '已連結森林餐館・'+(coinLink.grade===1?'小一上':'小五上') : '輸入自己的領幣碼，每課首次拿到 100 分，可領 40 枚金幣，每天限領一次。';
  $('coinForm').hidden=!!coinLink;
  $('coinUnlink').hidden=!coinLink;
  $('gradeOne').disabled=!!coinLink && coinLink.grade!==1;
  $('gradeFive').disabled=!!coinLink && coinLink.grade!==5;
}
function setupForestCoinLink() {
  if(embeddedGrade && coinLink?.grade!==embeddedGrade) coinLink=null;
  const form=$('coinForm');
  form.onsubmit=async event=>{
    event.preventDefault();
    const field=$('coinCode'), send=$('coinConnect');
    const code=field.value.trim().toUpperCase();
    if(!/^[A-F0-9]{16}$/.test(code)) {
      $('coinLinkStatus').textContent='請輸入 16 碼領幣碼。';
      return;
    }
    send.disabled=true;
    try {
      const result=await forestCoinRequest({action:'hanziLogin',code});
      if(result.status!=='connected'||![1,5].includes(result.grade)) {
        $('coinLinkStatus').textContent='領幣碼不符，請再試一次。'; return;
      }
      if(embeddedGrade && result.grade!==embeddedGrade) {
        $('coinLinkStatus').textContent='這組領幣碼屬於另一個年級，請使用這個年級的領幣碼。';
        return;
      }
      coinLink={grade:result.grade,code};
      try { sessionStorage.setItem(coinSessionKey,JSON.stringify(coinLink)); } catch {}
      field.value='';
      forestCoinRefresh();
      if(grade!==coinLink.grade) switchGrade(coinLink.grade);
      else start(active,false);
    } catch {
      $('coinLinkStatus').textContent='森林餐館暫時無法連線，請稍後重試。';
    } finally { send.disabled=false; }
  };
  $('coinUnlink').onclick=()=>{
    coinLink=null;
    try { sessionStorage.removeItem(coinSessionKey); } catch {}
    forestCoinRefresh();
    start(0,false);
  };
  forestCoinRefresh();
  if(coinLink && grade!==coinLink.grade) switchGrade(coinLink.grade,false);
}
function showForestCoinReward(parent,linkedRound) {
  if(!linkedRound || linkedRound.grade!==grade || (grade===1 && active>=lessons.length)) return;
  if(firstTry!==questions.length) {
    const notice=document.createElement('p');
    notice.textContent='每課首次拿到 100 分可領 40 枚金幣，再試一次吧！';
    parent.append(notice);
    return;
  }
  const card=document.createElement('aside');
  card.className='restaurant';
  const status=document.createElement('p');
  status.setAttribute('role','status');
  status.textContent='🪙 正在向森林餐館登記金幣…';
  card.append(status);
  parent.append(card);
  const link=document.createElement('a');
  link.href='https://ally10837-creator.github.io/forest/';
  link.textContent='回森林餐館';
  link.target='_blank';
  link.rel='noopener noreferrer';
  if(!embeddedGrade) card.append(link);
  const claim={action:'hanziReward',code:linkedRound.code,edition:grade===1?'nan115':'kan115',lesson:active,completed:questions.length,firstTry};
  const retry=button('重試入帳',send,card);
  retry.hidden=true;
  async function send() {
    retry.hidden=true;
    status.textContent='🪙 正在向森林餐館登記金幣…';
    try {
      const result=await forestCoinRequest(claim);
      if(result.status==='awarded') {
        status.textContent='🪙 已存入森林餐館 '+result.added+' 枚金幣！';
        if(card.isConnected) { celebrate('🪙 ✨'); tone(true); }
      } else if(result.status==='already') {
        status.textContent='這一課的滿分金幣已經領過了。';
      } else if(result.status==='daily_limit') {
        status.textContent='今天的 40 枚金幣已經領過了。這課可以改天再挑戰。';
      } else if(result.status==='review') {
        status.textContent='這筆金幣需要家長核對入帳紀錄。';
      } else if(result.status==='busy') {
        throw Error('忙碌');
      } else {
        status.textContent='這次的連結已失效，請重新連結再闖關。';
      }
    } catch {
      status.textContent='暫時無法確認金幣是否入帳，可以安全地重試。';
      retry.hidden=false;
    }
  }
  send();
}

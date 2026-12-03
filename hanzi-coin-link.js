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
  status.textContent=coinLink ? '已連結森林餐館・'+(coinLink.grade===1?'小一上':'小五上') : '輸入自己的領幣碼，首次答對一題累積 1 枚，當天滿 40 枚可領取。';
  refreshPiggyBank();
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
let piggyQueue = Promise.resolve();
const taipeiDay = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Taipei', year:'numeric', month:'2-digit', day:'2-digit'
}).format(new Date());

// 單題寫入遇到短暫斷線、伺服器忙碌時，用「同一個日期、課次、題號」重送：
// 後端依帳戶、日期、課次、題號去重，重送不會多算。領取不自動重送，按鈕仍在，由孩子再按一次（後端同樣只入帳一次）。
const piggyRetryDelays = [2000, 6000, 15000];
function piggyRequest(action, details = {}, account = coinLink, date = taipeiDay(), attempt = 0) {
  piggyQueue = piggyQueue.then(async () => {
    if (coinLink !== account || !account || date !== taipeiDay()) return;
    const status = $('piggyStatus');
    const claim = $('piggyClaim');
    claim.disabled = true;
    let retryable = true;
    try {
      const result = await forestCoinRequest({ action, code:account.code,
        edition:account.grade===1?'nan115':'kan115', date, ...details });
      if (coinLink !== account || date !== taipeiDay()) return;
      if (result.status !== 'ok' || result.date !== date ||
          !Number.isInteger(result.total) || result.total < 0 || result.total > 40 ||
          typeof result.claimed !== 'boolean') {
        retryable = result.status === 'busy' || result.status === 'retry';
        throw Error('撲滿資料無法確認');
      }
      status.textContent = result.claimed ? '今日已領取 40 枚代幣' : result.total+'／40 枚';
      claim.hidden = result.claimed || result.total !== 40;
    } catch {
      if (coinLink === account) status.textContent = '暫時無法同步撲滿，請稍後再確認。';
      if (action === 'hanziPiggyAnswer' && retryable && attempt < piggyRetryDelays.length && coinLink === account) {
        setTimeout(() => piggyRequest(action, details, account, date, attempt + 1), piggyRetryDelays[attempt]);
      }
    } finally {
      claim.disabled = false;
    }
  });
}
function refreshPiggyBank() {
  $('piggyClaim').hidden = true;
  $('piggyClaim').onclick = () => piggyRequest('hanziPiggyClaim');
  $('piggyStatus').textContent = coinLink ? '正在讀取今日進度…' : '連結森林餐館後即可累積代幣。';
  if (coinLink) piggyRequest('hanziPiggyStatus');
}
function recordPiggyBankAnswer(account, lesson, question) {
  if (!account || (account.grade===1 && lesson>=lessons.length)) return;
  piggyRequest('hanziPiggyAnswer', { lesson, question }, account);
}
let piggyDisplayedDay = taipeiDay();
setInterval(() => {
  const date = taipeiDay();
  if (date !== piggyDisplayedDay) {
    piggyDisplayedDay = date;
    refreshPiggyBank();
  }
}, 1000);

const forestCoinEndpoint = 'https://script.google.com/macros/s/AKfycbwuFQMVeL4SP46EGPCHMhnVuYeeU4b-Q1RFQmSWQB8LWhHYH2KzC6Wr4K7vX6Jwx0Jb/exec';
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
// 答題撲滿不需要領幣碼：孩子在森林餐館選好自己（昊昊＝小一、蔓蔓＝小五），
// 這裡依目前年級帶入對應的孩子；每人每天最多 40 枚、去重與領取只入帳一次都由後端處理。
const piggyAccounts = {
  1: { grade:1, childId:'harris', edition:'nan115' },
  5: { grade:5, childId:'candice', edition:'kan115' }
};
const piggyAccount = () => piggyAccounts[grade];
let piggyReady = false;
let piggyQueue = Promise.resolve();
const taipeiDay = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Asia/Taipei', year:'numeric', month:'2-digit', day:'2-digit'
}).format(new Date());

// 單題寫入遇到短暫斷線、伺服器忙碌時，用「同一個日期、課次、題號」重送：
// 後端依帳戶、日期、課次、題號去重，重送不會多算。領取不自動重送，按鈕仍在，由孩子再按一次（後端同樣只入帳一次）。
const piggyRetryDelays = [2000, 6000, 15000];
function piggyRequest(action, details = {}, account = piggyAccount(), date = taipeiDay(), attempt = 0) {
  piggyQueue = piggyQueue.then(async () => {
    if (piggyAccount() !== account || !account || date !== taipeiDay()) return;
    const status = $('piggyStatus');
    const claim = $('piggyClaim');
    claim.disabled = true;
    let retryable = true;
    try {
      const result = await forestCoinRequest({ action, childId:account.childId,
        edition:account.edition, date, ...details });
      if (piggyAccount() !== account || date !== taipeiDay()) return;
      if (result.status !== 'ok' || result.date !== date ||
          !Number.isInteger(result.total) || result.total < 0 || result.total > 40 ||
          typeof result.claimed !== 'boolean') {
        retryable = result.status === 'busy' || result.status === 'retry';
        throw Error('撲滿資料無法確認');
      }
      status.textContent = result.claimed ? '今日已領取 40 枚代幣' : result.total+'／40 枚';
      claim.hidden = result.claimed || result.total !== 40;
    } catch {
      if (piggyAccount() === account) status.textContent = '暫時無法同步撲滿，請稍後再確認。';
      if (action === 'hanziPiggyAnswer' && retryable && attempt < piggyRetryDelays.length && piggyAccount() === account) {
        setTimeout(() => piggyRequest(action, details, account, date, attempt + 1), piggyRetryDelays[attempt]);
      }
    } finally {
      claim.disabled = false;
    }
  });
}
function refreshPiggyBank() {
  if (!piggyReady) return;
  $('piggyClaim').hidden = true;
  $('piggyClaim').onclick = () => piggyRequest('hanziPiggyClaim');
  $('piggyStatus').textContent = '正在讀取今日進度…';
  piggyRequest('hanziPiggyStatus');
}
// 年級與頁面都準備好之後才第一次讀取，避免先讀到預設的小一再切到小五而多送一次請求。
function startPiggyBank() { piggyReady = true; refreshPiggyBank(); }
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

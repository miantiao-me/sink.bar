import { signal } from "@preact/signals";

export type Locale = "en" | "zh-Hans" | "zh-Hant" | "ja" | "ko";

const STRINGS: Record<Exclude<Locale, "en">, Record<string, string>> = {
  "zh-Hans": {
    Select: "选择",
    "View analytics": "详细统计",
    "No links yet": "暂无链接",
    Back: "返回",
    Dismiss: "关闭",
    "Add the instance URL and its site token in this dashboard's inputs.":
      "请在此看板的输入项中填写实例 URL 和站点令牌。",
    "Connect to Sink": "连接 Sink",
    Copied: "已复制",
    Copy: "复制",
    "Copy short link": "复制短链接",
    "Couldn't load stats": "无法加载统计数据",
    Countries: "国家/地区",
    Direct: "直接访问",
    "Drop a URL here to shorten": "将链接拖放到此处即可缩短",
    "Enter an HTTP or HTTPS URL.": "请输入 HTTP 或 HTTPS 链接。",
    "Instance URL must be an http:// or https:// URL without credentials.":
      "实例 URL 必须是 http:// 或 https:// 网址，且不能包含用户名或密码。",
    "Invalid Sink link response.": "Sink 链接响应无效。",
    "Invalid Sink response.": "Sink 响应无效。",
    "Link created. Couldn't copy it. Click to copy again.":
      "链接已创建，但无法复制。点击再次复制。",
    "Loading Sink…": "正在加载 Sink…",
    "Loading statistics…": "正在加载统计数据…",
    "No valid URL found.": "未找到有效的链接。",
    "Not configured": "尚未配置",
    Open: "打开",
    "Open Settings": "打开设置",
    "Open Sink": "打开 Sink",
    "Open Sink to configure your account.": "打开 Sink 看板以配置账户。",
    "Open Sink to shorten links.": "打开 Sink 看板即可缩短链接。",
    "Open in Sink": "在 Sink 中打开",
    "Paste a URL": "粘贴链接",
    Range: "时间范围",
    Referrers: "引荐来源",
    Refresh: "刷新",
    Share: "分享",
    "Share short link": "分享短链接",
    "Shorten URL": "缩短链接",
    "Shorten and copy": "缩短并复制",
    "Shortening…": "正在缩短…",
    "Sink API not found. Check the instance URL.": "找不到 Sink API，请检查实例 URL。",
    "Sink rate limit reached. Try again later.": "已达到 Sink 速率限制，请稍后重试。",
    "Sink request failed: HTTP {status}": "Sink 请求失败：HTTP {status}",
    "The request timed out.": "请求超时。",
    "The request timed out. Try again.": "请求超时，请重试。",
    "The site token lacks permission for this action.": "此站点令牌缺少执行该操作的权限。",
    "The site token was rejected.": "站点令牌被拒绝。",
    "Top links": "热门链接",
    "Try again": "重试",
    "URL to shorten": "要缩短的链接",
    Unknown: "未知",
    Visitors: "访客",
    "Visitors and visits by day": "按天统计的访客和访问",
    "Visitors and visits by hour": "按小时统计的访客和访问",
    Visits: "访问",
    "Visits by day": "按天统计的访问",
    "Visits by hour": "按小时统计的访问",
    "down {p}": "下降 {p}",
    new: "新增",
    "up {p}": "上升 {p}",
    "{n} visit in 24 hours": "24 小时内 {n} 次访问",
    "{n} visits in 24 hours": "24 小时内 {n} 次访问",
  },
  "zh-Hant": {
    Select: "選擇",
    "View analytics": "詳細統計",
    "No links yet": "暫無連結",
    Back: "返回",
    Dismiss: "關閉",
    "Add the instance URL and its site token in this dashboard's inputs.":
      "請在此看板的輸入項中填寫實例 URL 和網站權杖。",
    "Connect to Sink": "連接 Sink",
    Copied: "已拷貝",
    Copy: "拷貝",
    "Copy short link": "拷貝短網址",
    "Couldn't load stats": "無法載入統計資料",
    Countries: "國家/地區",
    Direct: "直接造訪",
    "Drop a URL here to shorten": "將網址拖放到此處即可縮短",
    "Enter an HTTP or HTTPS URL.": "請輸入 HTTP 或 HTTPS 網址。",
    "Instance URL must be an http:// or https:// URL without credentials.":
      "實例 URL 必須是 http:// 或 https:// 網址，且不能包含使用者名稱或密碼。",
    "Invalid Sink link response.": "Sink 連結回應無效。",
    "Invalid Sink response.": "Sink 回應無效。",
    "Link created. Couldn't copy it. Click to copy again.":
      "連結已建立，但無法拷貝。按一下再次拷貝。",
    "Loading Sink…": "正在載入 Sink…",
    "Loading statistics…": "正在載入統計資料…",
    "No valid URL found.": "找不到有效的網址。",
    "Not configured": "尚未設定",
    Open: "開啟",
    "Open Settings": "開啟設定",
    "Open Sink": "開啟 Sink",
    "Open Sink to configure your account.": "開啟 Sink 看板以設定帳號。",
    "Open Sink to shorten links.": "開啟 Sink 看板即可縮短連結。",
    "Open in Sink": "在 Sink 中開啟",
    "Paste a URL": "貼上網址",
    Range: "時間範圍",
    Referrers: "參照來源",
    Refresh: "重新整理",
    Share: "分享",
    "Share short link": "分享短網址",
    "Shorten URL": "縮短網址",
    "Shorten and copy": "縮短並拷貝",
    "Shortening…": "正在縮短…",
    "Sink API not found. Check the instance URL.": "找不到 Sink API，請檢查實例 URL。",
    "Sink rate limit reached. Try again later.": "已達到 Sink 速率限制，請稍後再試。",
    "Sink request failed: HTTP {status}": "Sink 請求失敗：HTTP {status}",
    "The request timed out.": "請求逾時。",
    "The request timed out. Try again.": "請求逾時，請再試一次。",
    "The site token lacks permission for this action.": "此網站權杖缺少執行該操作的權限。",
    "The site token was rejected.": "網站權杖遭拒。",
    "Top links": "熱門連結",
    "Try again": "重試",
    "URL to shorten": "要縮短的網址",
    Unknown: "未知",
    Visitors: "訪客",
    "Visitors and visits by day": "按天統計的訪客和造訪",
    "Visitors and visits by hour": "按小時統計的訪客和造訪",
    Visits: "造訪",
    "Visits by day": "按天統計的造訪",
    "Visits by hour": "按小時統計的造訪",
    "down {p}": "下降 {p}",
    new: "新增",
    "up {p}": "上升 {p}",
    "{n} visit in 24 hours": "24 小時內 {n} 次造訪",
    "{n} visits in 24 hours": "24 小時內 {n} 次造訪",
  },
  ja: {
    Select: "選択",
    "View analytics": "統計の詳細",
    "No links yet": "リンクはありません",
    Back: "戻る",
    Dismiss: "閉じる",
    "Add the instance URL and its site token in this dashboard's inputs.":
      "このダッシュボードの入力項目にインスタンスの URL とサイトトークンを追加してください。",
    "Connect to Sink": "Sink に接続",
    Copied: "コピーしました",
    Copy: "コピー",
    "Copy short link": "短縮リンクをコピー",
    "Couldn't load stats": "統計を読み込めません",
    Countries: "国/地域",
    Direct: "直接",
    "Drop a URL here to shorten": "URL をここにドロップして短縮",
    "Enter an HTTP or HTTPS URL.": "HTTP または HTTPS の URL を入力してください。",
    "Instance URL must be an http:// or https:// URL without credentials.":
      "インスタンス URL は認証情報を含まない http:// または https:// の URL にしてください。",
    "Invalid Sink link response.": "Sink のリンク応答が無効です。",
    "Invalid Sink response.": "Sink の応答が無効です。",
    "Link created. Couldn't copy it. Click to copy again.":
      "リンクを作成しましたが、コピーできませんでした。クリックしてもう一度コピーしてください。",
    "Loading Sink…": "Sink を読み込み中…",
    "Loading statistics…": "統計を読み込み中…",
    "No valid URL found.": "有効な URL が見つかりません。",
    "Not configured": "未設定",
    Open: "開く",
    "Open Settings": "設定を開く",
    "Open Sink": "Sink を開く",
    "Open Sink to configure your account.": "Sink を開いてアカウントを設定してください。",
    "Open Sink to shorten links.": "Sink を開いてリンクを短縮してください。",
    "Open in Sink": "Sink で開く",
    "Paste a URL": "URL を貼り付け",
    Range: "期間",
    Referrers: "参照元",
    Refresh: "更新",
    Share: "共有",
    "Share short link": "短縮リンクを共有",
    "Shorten URL": "URL を短縮",
    "Shorten and copy": "短縮してコピー",
    "Shortening…": "短縮中…",
    "Sink API not found. Check the instance URL.":
      "Sink API が見つかりません。インスタンスの URL を確認してください。",
    "Sink rate limit reached. Try again later.":
      "Sink のレート制限に達しました。しばらくしてから再試行してください。",
    "Sink request failed: HTTP {status}": "Sink のリクエストに失敗しました：HTTP {status}",
    "The request timed out.": "リクエストがタイムアウトしました。",
    "The request timed out. Try again.":
      "リクエストがタイムアウトしました。もう一度お試しください。",
    "The site token lacks permission for this action.":
      "このサイトトークンにはこの操作の権限がありません。",
    "The site token was rejected.": "サイトトークンが拒否されました。",
    "Top links": "上位のリンク",
    "Try again": "再試行",
    "URL to shorten": "短縮する URL",
    Unknown: "不明",
    Visitors: "訪問者",
    "Visitors and visits by day": "日ごとの訪問者と訪問",
    "Visitors and visits by hour": "時間ごとの訪問者と訪問",
    Visits: "訪問",
    "Visits by day": "日ごとの訪問",
    "Visits by hour": "時間ごとの訪問",
    "down {p}": "{p} 減少",
    new: "新規",
    "up {p}": "{p} 増加",
    "{n} visit in 24 hours": "24 時間で {n} 回の訪問",
    "{n} visits in 24 hours": "24 時間で {n} 回の訪問",
  },
  ko: {
    Select: "선택",
    "View analytics": "상세 통계",
    "No links yet": "링크 없음",
    Back: "뒤로",
    Dismiss: "닫기",
    "Add the instance URL and its site token in this dashboard's inputs.":
      "이 대시보드의 입력 항목에 인스턴스 URL과 사이트 토큰을 추가하세요.",
    "Connect to Sink": "Sink 연결",
    Copied: "복사됨",
    Copy: "복사",
    "Copy short link": "짧은 링크 복사",
    "Couldn't load stats": "통계를 불러올 수 없습니다",
    Countries: "국가/지역",
    Direct: "직접",
    "Drop a URL here to shorten": "URL을 여기에 놓아 줄이기",
    "Enter an HTTP or HTTPS URL.": "HTTP 또는 HTTPS URL을 입력하세요.",
    "Instance URL must be an http:// or https:// URL without credentials.":
      "인스턴스 URL은 자격 증명이 없는 http:// 또는 https:// URL이어야 합니다.",
    "Invalid Sink link response.": "Sink 링크 응답이 올바르지 않습니다.",
    "Invalid Sink response.": "Sink 응답이 올바르지 않습니다.",
    "Link created. Couldn't copy it. Click to copy again.":
      "링크를 만들었지만 복사하지 못했습니다. 클릭해 다시 복사하세요.",
    "Loading Sink…": "Sink를 불러오는 중…",
    "Loading statistics…": "통계를 불러오는 중…",
    "No valid URL found.": "유효한 URL을 찾을 수 없습니다.",
    "Not configured": "설정되지 않음",
    Open: "열기",
    "Open Settings": "설정 열기",
    "Open Sink": "Sink 열기",
    "Open Sink to configure your account.": "Sink를 열어 계정을 설정하세요.",
    "Open Sink to shorten links.": "Sink를 열어 링크를 줄이세요.",
    "Open in Sink": "Sink에서 열기",
    "Paste a URL": "URL 붙여넣기",
    Range: "기간",
    Referrers: "리퍼러",
    Refresh: "새로 고침",
    Share: "공유",
    "Share short link": "짧은 링크 공유",
    "Shorten URL": "URL 줄이기",
    "Shorten and copy": "줄이고 복사",
    "Shortening…": "줄이는 중…",
    "Sink API not found. Check the instance URL.":
      "Sink API를 찾을 수 없습니다. 인스턴스 URL을 확인하세요.",
    "Sink rate limit reached. Try again later.":
      "Sink 요청 한도에 도달했습니다. 나중에 다시 시도하세요.",
    "Sink request failed: HTTP {status}": "Sink 요청 실패: HTTP {status}",
    "The request timed out.": "요청 시간이 초과되었습니다.",
    "The request timed out. Try again.": "요청 시간이 초과되었습니다. 다시 시도하세요.",
    "The site token lacks permission for this action.":
      "이 사이트 토큰에는 이 작업에 대한 권한이 없습니다.",
    "The site token was rejected.": "사이트 토큰이 거부되었습니다.",
    "Top links": "인기 링크",
    "Try again": "다시 시도",
    "URL to shorten": "줄일 URL",
    Unknown: "알 수 없음",
    Visitors: "방문자",
    "Visitors and visits by day": "일별 방문자 및 방문",
    "Visitors and visits by hour": "시간별 방문자 및 방문",
    Visits: "방문",
    "Visits by day": "일별 방문",
    "Visits by hour": "시간별 방문",
    "down {p}": "{p} 감소",
    new: "신규",
    "up {p}": "{p} 증가",
    "{n} visit in 24 hours": "24시간 동안 방문 {n}회",
    "{n} visits in 24 hours": "24시간 동안 방문 {n}회",
  },
};

export function matchLocale(tag: string): Locale | null {
  const lower = tag.trim().toLowerCase().split(".")[0].replaceAll("_", "-");
  if (/^zh-(hant|tw|hk|mo)(?:-|$)/.test(lower)) return "zh-Hant";
  if (/^zh(?:-|$)/.test(lower)) return "zh-Hans";
  if (/^ja(?:-|$)/.test(lower)) return "ja";
  if (/^ko(?:-|$)/.test(lower)) return "ko";
  if (/^en(?:-|$)/.test(lower)) return "en";
  return null;
}

function detectLanguage(): Locale {
  if (typeof navigator === "undefined") return "en";
  const tags = Array.isArray(navigator.languages)
    ? navigator.languages
    : typeof navigator.language === "string"
      ? [navigator.language]
      : [];
  for (const tag of tags) {
    const matched = matchLocale(String(tag));
    if (matched) return matched;
  }
  return "en";
}

export const currentLocale = signal<Locale>(detectLanguage());

export async function initLocale(): Promise<void> {
  let next: Locale | null = null;
  if (typeof $metrix !== "undefined") {
    try {
      if (await $metrix.caniuse?.("app.locale")) {
        const raw = await $metrix.system?.("app.locale");
        if (raw) next = matchLocale(raw) ?? "en";
      }
    } catch {
      // Fall back to navigator languages when host locale APIs fail.
    }
  }
  if (!next) next = detectLanguage();
  if (next !== currentLocale.value) {
    currentLocale.value = next;
    if (typeof $metrix !== "undefined") $metrix.invalidate();
  }
}

export function tr(source: string): string {
  const lang = currentLocale.value;
  if (lang === "en") return source;
  return STRINGS[lang][source] ?? source;
}

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] === undefined ? "" : String(values[key]),
  );
}

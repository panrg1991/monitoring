// 前端操作留痕：
// - 记录页面切换、按钮/链接点击、Vue 与全局异常
// - 批量上报到 /api/log/client，由服务端按「车间 / 后台」分别写入操作日志与异常日志
// - 不采集输入框内容，避免密码等敏感信息落盘

let clientApp = 'display';
const queue = [];
let timer = null;

const MAX_QUEUE = 60;
const FLUSH_DELAY = 1200;
const MAX_BATCH = 20;

export function setClientApp(app) {
  clientApp = app === 'admin' ? 'admin' : 'display';
}

export function getClientApp() {
  return clientApp;
}

function currentPage() {
  if (typeof location === 'undefined') return '';
  return `${location.pathname}${location.hash || ''}`.slice(0, 160);
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush();
  }, FLUSH_DELAY);
}

// type: 'action' | 'error'
export function track(type, action, target = '', detail = '') {
  try {
    queue.push({
      type: type === 'error' ? 'error' : 'action',
      action: String(action || '').slice(0, 80),
      target: String(target || '').slice(0, 160),
      detail: String(detail || '').slice(0, 300),
      page: currentPage(),
      ts: Date.now(),
    });
    if (queue.length > MAX_QUEUE) queue.shift();
    schedule();
  } catch {
    // 埋点失败不能影响业务
  }
}

export function flush() {
  if (!queue.length) return;
  const events = queue.splice(0, MAX_BATCH);
  const payload = JSON.stringify({ app: clientApp, events });

  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      const ok = navigator.sendBeacon('/api/log/client', blob);
      if (!ok) {
        // 浏览器拒绝发送时放回队列，等待下次
        queue.unshift(...events);
        return;
      }
    } else {
      fetch('/api/log/client', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-App': clientApp,
          'X-Client-Page': currentPage(),
        },
        body: payload,
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => { /* 网络异常时丢弃本批，避免无限重试 */ });
    }
  } catch {
    // 忽略上报异常
  }

  if (queue.length) schedule();
}

// 描述被点击元素：只取标签/标识/文本，不读取输入值
function describeElement(el) {
  if (!el || !el.tagName) return '';
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    return `${tag}${el.type ? `[type=${el.type}]` : ''}`;
  }
  const text = String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '')
    .replace(/\s+/g, ' ')
    .trim();
  const id = el.id ? `#${el.id}` : '';
  return `${tag}${id}${text ? ` ${text.slice(0, 60)}` : ''}`.trim();
}

export function installTelemetry(vueApp) {
  // 页面切换（SPA 使用 hash 路由）
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => track('action', 'navigate', currentPage()));

    // 点击：捕获阶段记录按钮 / 链接 / 可点击容器
    document.addEventListener('click', (event) => {
      const el = event.target && event.target.closest
        ? event.target.closest('button, a, [role="button"], .btn, .tab, .nav-item, [data-track]')
        : null;
      if (!el) return;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
      const label = el.getAttribute('data-track') || describeElement(el);
      track('action', 'click', label);
    }, true);

    // 全局脚本异常
    window.addEventListener('error', (event) => {
      track(
        'error',
        'window_error',
        String(event.message || 'script error').slice(0, 160),
        `${event.filename || ''}:${event.lineno || 0}`
      );
    });

    // 未处理的 Promise 拒绝
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event && event.reason;
      track('error', 'unhandled_rejection', String((reason && reason.message) || reason || '').slice(0, 160));
    });

    // 页面隐藏 / 卸载前尽量把队列写完
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  }

  // Vue 组件异常
  if (vueApp && vueApp.config) {
    vueApp.config.errorHandler = (err, instance, info) => {
      track('error', 'vue_error', String(info || '').slice(0, 80), String((err && err.stack) || err || '').slice(0, 300));
      // 保留控制台输出，便于本地排查
      console.error(err);
    };
  }
}

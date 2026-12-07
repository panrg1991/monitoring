// 看板轮询组合式函数
// 长期无人值守场景下的三条底线：
//   1. 并发保护：上一次请求未返回时跳过本轮，避免弱网/断网时请求叠加打满连接
//   2. 失败退避：连续失败时轮询间隔翻倍（上限 maxInterval），恢复后回到基础间隔
//   3. 页面隐藏暂停：标签页不可见时不发请求，恢复可见时立即补拉一次（显示端大屏可关闭）
// options.pauseOnHidden = false 时，即使页面隐藏也继续轮询——用于车间看板大屏：
//   某些工控机 / 副屏 / 屏保场景下浏览器会把页面标记为 hidden，若因此停刷会导致大屏数据陈旧
import { computed, onBeforeUnmount, ref } from 'vue';

export function useAutoRefresh(task, options = {}) {
  const baseInterval = Math.max(2000, Number(options.interval) || 20000);
  const maxInterval = Math.max(baseInterval, Number(options.maxInterval) || baseInterval * 4);
  const timeout = Math.max(1000, Number(options.timeout) || 10000);
  const pauseOnHidden = options.pauseOnHidden !== false;

  const lastUpdated = ref(0);
  const failing = ref(false);
  const running = ref(false);

  let timer = null;
  let started = false;
  let inFlight = false;
  let currentInterval = baseInterval;

  const lastUpdatedText = computed(() => {
    if (!lastUpdated.value) return '数据加载中…';
    const date = new Date(lastUpdated.value);
    const pad = (n) => String(n).padStart(2, '0');
    return `更新于 ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  });

  // 已有数据但最近一次刷新失败：界面应明显降级，避免把旧数据当实时数据看
  const stale = computed(() => failing.value && lastUpdated.value > 0);

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function schedule() {
    clearTimer();
    if (!started) return;
    if (pauseOnHidden && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    timer = setTimeout(run, currentInterval);
  }

  async function run() {
    if (inFlight) return;
    inFlight = true;
    running.value = true;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const abortTimer = controller ? setTimeout(() => controller.abort(), timeout) : null;
    try {
      await task({ signal: controller ? controller.signal : undefined });
      lastUpdated.value = Date.now();
      failing.value = false;
      currentInterval = baseInterval;
    } catch (err) {
      failing.value = true;
      currentInterval = Math.min(maxInterval, currentInterval * 2);
      if (typeof options.onError === 'function') options.onError(err);
    } finally {
      if (abortTimer) clearTimeout(abortTimer);
      inFlight = false;
      running.value = false;
      schedule();
    }
  }

  function start(immediate = true) {
    started = true;
    currentInterval = baseInterval;
    clearTimer();
    if (immediate) run();
    else schedule();
  }

  function stop() {
    started = false;
    clearTimer();
  }

  function onVisibilityChange() {
    if (!started) return;
    if (pauseOnHidden && document.visibilityState === 'hidden') {
      clearTimer();
      return;
    }
    clearTimer();
    run();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  onBeforeUnmount(() => {
    stop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  });

  return { start, stop, refresh: run, lastUpdated, lastUpdatedText, stale, failing, running };
}

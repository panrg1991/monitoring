<template>
  <div class="board-shell">
    <div class="bg-grid"></div>
    <div class="bg-glow"></div>

    <header class="board-top">
      <div class="brand">
        <span class="logo">MES</span>
        <b>压铸车间</b>
      </div>
      <div class="title">
        <h1>压铸制造管理系统</h1>
        <p>DIE CASTING MANUFACTURING BOARD</p>
      </div>
      <div class="meta">
        <span class="clock">{{ clockText }}</span>
        <span class="date">{{ dateText }}</span>
      </div>
    </header>

    <main class="board-main">
      <section class="col col-left">
        <DeviceStatusPanel :devices="data.devices" />
        <HourlyChart :hours="data.hourly" />
        <AlarmPanel :alarms="data.alarms" />
      </section>

      <section class="col col-right">
        <div class="kpi-row">
          <div class="panel kpi-output">
            <div class="panel-head">
              <span class="bar"></span>
              <h2>当前产量</h2>
              <em>Current Output</em>
            </div>
            <strong class="big-number">{{ formatNumber(data.output.today) }}</strong>
            <div class="kpi-foot">
              <span title="仅在产计划（运行中 / 已暂停）">在产计划 <b>{{ formatNumber(data.output.plan) }}</b></span>
              <span>完成度 <b>{{ data.output.rate }}%</b></span>
            </div>
          </div>

          <div class="panel kpi-gauges">
            <GaugeRing label="良品率" :value="data.output.qualified_rate" color="#38e8ff" />
            <GaugeRing label="开机率" :value="data.output.running_rate" color="#7c8cff" />
          </div>
        </div>

        <div class="task-area">
          <section class="panel current-task">
            <div class="panel-head">
              <span class="bar"></span>
              <h2>当前任务</h2>
              <em>In-production Task</em>
              <span v-if="currentTasks.length" class="head-count">{{ currentTasks.length }}</span>
            </div>
            <div class="task-list">
              <TaskCard
                v-for="task in currentTasks"
                :key="`${task.device_code}-${task.plan_code}`"
                :task="task"
                compact
                highlight
              />
              <p v-if="!currentTasks.length" class="empty">暂无当前任务</p>
            </div>
          </section>

          <section class="panel pending-task">
            <div class="panel-head">
              <span class="bar"></span>
              <h2>待产 / 暂停</h2>
              <em>Pre-production &amp; Paused</em>
            </div>
            <div class="pending-list">
              <TaskCard
                v-for="task in pendingAndPaused"
                :key="`${task.status}-${task.device_code}-${task.plan_code}`"
                :task="task"
                compact
              />
              <p v-if="!pendingAndPaused.length" class="empty">暂无待产 / 暂停任务</p>
            </div>
          </section>
        </div>
      </section>
    </main>

    <footer class="board-foot">
      <span :class="{ stale: stale }">数据时间：{{ data.generated_at || '—' }}</span>
      <span class="sep"></span>
      <span>每 5 秒自动刷新 · {{ lastUpdatedText }}</span>
      <span v-if="error" class="warn">连接异常，正在重试…</span>
      <span class="version">MES Monitor · 车间大屏</span>
    </footer>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useAutoRefresh } from '../shared/useAutoRefresh';
import DeviceStatusPanel from './components/DeviceStatusPanel.vue';
import HourlyChart from './components/HourlyChart.vue';
import AlarmPanel from './components/AlarmPanel.vue';
import GaugeRing from './components/GaugeRing.vue';
import TaskCard from './components/TaskCard.vue';

const POLL_INTERVAL = 5000;

const emptyData = () => ({
  generated_at: '',
  devices: { total: 0, running: 0, warning: 0, error: 0, idle: 0, list: [] },
  output: { today: 0, plan: 0, rate: 0, qualified_rate: 0, running_rate: 0 },
  hourly: [],
  current_tasks: [],
  paused_tasks: [],
  pending_tasks: [],
  alarms: [],
});

const data = ref(emptyData());

// 当前任务：多台设备可能各有一条执行中计划
const currentTasks = computed(() => data.value.current_tasks || []);
// 待产 + 暂停：暂停计划优先展示（先恢复才能继续产）
const pendingAndPaused = computed(() => [
  ...(data.value.paused_tasks || []),
  ...(data.value.pending_tasks || []),
]);
const clockText = ref('');
const dateText = ref('');

let clockTimer = null;

// 轮询自带并发保护、8 秒超时与失败退避，断网时不会叠加请求；失败时在下一次成功前保留旧数据并标红
async function load({ signal } = {}) {
  const res = await fetch('/api/board/overview', { cache: 'no-store', signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  data.value = await res.json();
}

const {
  start: startPolling,
  lastUpdatedText,
  stale,
  failing: error,
} = useAutoRefresh(load, { interval: POLL_INTERVAL, timeout: 8000, pauseOnHidden: false });

function pad(value) {
  return String(value).padStart(2, '0');
}

function tick() {
  const now = new Date();
  clockText.value = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const week = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
  dateText.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} 星期${week}`;
}

function formatNumber(value) {
  return String(Number(value) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

onMounted(() => {
  tick();
  clockTimer = setInterval(tick, 1000);
  startPolling();
});

onUnmounted(() => {
  clearInterval(clockTimer);
});
</script>

<style>
:root {
  --c-cyan: #38e8ff;
  --c-blue: #3f7cff;
  --c-text: #dce9ff;
  --c-muted: #8fb3ee;
  --panel-bg: linear-gradient(180deg, rgba(22, 44, 110, 0.45), rgba(10, 20, 58, 0.35));
  --panel-border: rgba(90, 160, 255, 0.22);
}

* {
  box-sizing: border-box;
}

html,
body,
#board {
  height: 100%;
  margin: 0;
}

body {
  background: #04081a;
  color: var(--c-text);
  font-family: 'Bahnschrift', 'Microsoft YaHei', 'PingFang SC', sans-serif;
  overflow: hidden;
}

.board-shell {
  position: relative;
  height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 10px 18px 6px;
  background: radial-gradient(ellipse at 50% -10%, #1b2a6b 0%, #0a1233 45%, #04081a 100%);
  overflow: hidden;
}

.bg-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(80, 140, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(80, 140, 255, 0.06) 1px, transparent 1px);
  background-size: 44px 44px;
  pointer-events: none;
}

.bg-glow {
  position: absolute;
  left: 50%;
  top: -280px;
  width: 900px;
  height: 520px;
  transform: translateX(-50%);
  background: radial-gradient(ellipse, rgba(56, 232, 255, 0.16), transparent 65%);
  pointer-events: none;
}

/* ---------- 顶部 ---------- */
.board-top {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 2fr 1fr;
  align-items: center;
  padding: 4px 6px 10px;
  border-bottom: 1px solid rgba(90, 160, 255, 0.18);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #a9c6f5;
  font-size: 13px;
  letter-spacing: 2px;
}

.brand .logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 26px;
  border-radius: 4px;
  background: linear-gradient(135deg, #2f6cff, #38e8ff);
  color: #041028;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0;
  box-shadow: 0 0 16px rgba(56, 232, 255, 0.45);
}

.title {
  text-align: center;
}

.title h1 {
  margin: 0;
  font-size: clamp(22px, 2.1vw, 34px);
  letter-spacing: 6px;
  font-weight: 600;
  color: #eaf6ff;
  text-shadow: 0 0 22px rgba(56, 232, 255, 0.55), 0 0 46px rgba(56, 120, 255, 0.35);
}

.title p {
  margin: 3px 0 0;
  font-size: 10px;
  letter-spacing: 4px;
  color: #5b7dad;
}

.meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.meta .clock {
  font-size: clamp(18px, 1.6vw, 26px);
  color: #b9e8ff;
  letter-spacing: 2px;
  font-family: 'Bahnschrift', monospace;
  text-shadow: 0 0 12px rgba(56, 232, 255, 0.4);
}

.meta .date {
  font-size: 11px;
  color: #6f90c4;
}

/* ---------- 主体 ---------- */
.board-main {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 27% 1fr;
  gap: 12px;
  padding-top: 12px;
}

.col {
  min-height: 0;
}

.col-left {
  display: grid;
  grid-template-rows: 1.02fr 0.96fr 1.02fr;
  gap: 12px;
}

.col-right {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

.kpi-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 12px;
  height: clamp(150px, 24%, 210px);
  flex: none;
}

.kpi-output {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.big-number {
  display: block;
  font-size: clamp(40px, 4.4vw, 74px);
  line-height: 1.05;
  letter-spacing: 5px;
  color: #eaf9ff;
  text-shadow: 0 0 18px rgba(56, 232, 255, 0.65), 0 0 42px rgba(56, 150, 255, 0.35);
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
}

.kpi-foot {
  display: flex;
  gap: 26px;
  font-size: 12px;
  color: #85a6d8;
  letter-spacing: 1px;
}

.kpi-foot b {
  color: #8fe6ff;
  font-size: 14px;
  margin-left: 2px;
}

.kpi-gauges {
  display: flex;
  align-items: center;
  justify-content: space-around;
}

.task-area {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 12px;
}

.current-task,
.pending-task {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.current-task > :last-child {
  flex: 1;
  min-height: 0;
}

/* 当前任务与待产/暂停都是列表：设备多时可滚动，不挤压 KPI 区域 */
.task-list,
.pending-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.head-count {
  margin-left: auto;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: rgba(56, 232, 255, 0.14);
  color: #8fe6ff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  flex: none;
}

.empty {
  margin: auto;
  color: #5f7cab;
  font-size: 13px;
}

/* ---------- 通用容器 ---------- */
.panel {
  position: relative;
  border: 1px solid var(--panel-border);
  border-radius: 8px;
  background: var(--panel-bg);
  box-shadow: inset 0 0 28px rgba(40, 100, 220, 0.12), 0 0 14px rgba(8, 22, 60, 0.5);
  padding: 10px 12px;
  min-height: 0;
}

.panel::before,
.panel::after {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: rgba(56, 232, 255, 0.55);
  border-style: solid;
  pointer-events: none;
}

.panel::before {
  left: -1px;
  top: -1px;
  border-width: 2px 0 0 2px;
  border-radius: 8px 0 0 0;
}

.panel::after {
  right: -1px;
  bottom: -1px;
  border-width: 0 2px 2px 0;
  border-radius: 0 0 8px 0;
}

.panel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex: none;
}

.panel-head .bar {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--c-cyan), var(--c-blue));
  box-shadow: 0 0 8px rgba(56, 232, 255, 0.7);
}

.panel-head h2 {
  margin: 0;
  font-size: clamp(13px, 0.95vw, 16px);
  font-weight: 600;
  letter-spacing: 1.5px;
  color: #dceaff;
}

.panel-head em {
  font-style: normal;
  font-size: 10px;
  color: #5f7cab;
  letter-spacing: 0.5px;
}

/* ---------- 底部 ---------- */
.board-foot {
  position: relative;
  z-index: 1;
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 6px 2px;
  font-size: 11px;
  color: #5d7cab;
}

.board-foot .sep {
  width: 1px;
  height: 10px;
  background: rgba(90, 160, 255, 0.25);
}

.board-foot .warn {
  color: #ffb36b;
}

/* 数据过期降级：刷新失败时数据时间标红，避免把旧数据当实时数据看 */
.board-foot .stale {
  color: #ff7a90;
  font-weight: 600;
}

.board-foot .version {
  margin-left: auto;
  letter-spacing: 1px;
}

@media (max-width: 1500px) {
  .board-main {
    grid-template-columns: 30% 1fr;
  }

  .kpi-row {
    height: clamp(140px, 23%, 190px);
  }
}

@media (max-width: 1200px) {
  .board-shell {
    padding: 8px 10px 4px;
  }

  .board-main {
    grid-template-columns: 32% 1fr;
    gap: 8px;
  }

  .col-left,
  .task-area,
  .kpi-row {
    gap: 8px;
  }

  .panel {
    padding: 8px 9px;
  }
}
</style>

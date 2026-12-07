<template>
  <section class="panel device-panel">
    <header class="panel-head">
      <span class="bar"></span>
      <h2>设备运行状态</h2>
      <em>Equipment Running Status</em>
    </header>

    <div class="summary">
      <div v-for="item in summaryItems" :key="item.key" class="summary-item">
        <strong :style="{ color: item.color }">{{ item.value }}</strong>
        <span>{{ item.label }}</span>
      </div>
    </div>

    <div class="device-grid">
      <div v-for="device in devices.list" :key="device.code || device.name" class="device-item">
        <i class="dot" :class="statusKey(device.status)"></i>
        <div class="device-text">
          <b>{{ device.name }}</b>
          <small>{{ device.code || device.location || '—' }}</small>
        </div>
        <span class="state" :class="statusKey(device.status)">{{ statusText(device.status) }}</span>
      </div>
      <p v-if="!devices.list.length" class="empty">暂无设备数据</p>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  devices: {
    type: Object,
    default: () => ({ total: 0, running: 0, warning: 0, error: 0, idle: 0, list: [] }),
  },
});

// 颜色口径：运行=绿、待机=黄、报警=红、关机=灰；采集端不产生预警，历史 warning 按待机呈现
const summaryItems = computed(() => [
  { key: 'running', label: '运行', value: props.devices.running || 0, color: '#5ef2b8' },
  { key: 'idle', label: '待机', value: props.devices.idle || 0, color: '#ffd166' },
  { key: 'error', label: '报警', value: props.devices.error || 0, color: '#ff5d7a' },
  { key: 'offline', label: '关机', value: props.devices.offline || 0, color: '#64708c' },
  { key: 'utilization', label: '今日稼动率', value: formatRate(props.devices.utilization_rate), color: '#38e8ff' },
]);

// 历史数据里的 warning 归并到 idle，避免出现图例/配色里没有的状态
function statusKey(status) {
  const key = String(status || '').toLowerCase();
  return key === 'warning' ? 'idle' : key;
}

function statusText(status) {
  const map = { running: '运行', idle: '待机', error: '报警', offline: '关机' };
  return map[statusKey(status)] || '关机';
}

function formatRate(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0%';
  return `${Number(num.toFixed(1))}%`;
}
</script>

<style scoped>
.device-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.summary {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
  margin: 10px 0 12px;
}

.summary-item {
  background: rgba(56, 232, 255, 0.06);
  border: 1px solid rgba(90, 160, 255, 0.16);
  border-radius: 6px;
  padding: 6px 3px;
  text-align: center;
}

.summary-item strong {
  display: block;
  font-size: clamp(16px, 1.35vw, 22px);
  font-family: 'Bahnschrift', 'DIN Alternate', sans-serif;
  line-height: 1.1;
}

.summary-item span {
  font-size: 10px;
  color: #8fb3ee;
  white-space: nowrap;
}

.device-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  align-content: start;
}

.device-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(18, 38, 92, 0.5);
  border: 1px solid rgba(90, 160, 255, 0.12);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
  background: #557;
}

.dot.running { background: #5ef2b8; box-shadow: 0 0 8px #5ef2b8; }
.dot.idle { background: #ffd166; box-shadow: 0 0 8px rgba(255, 209, 102, 0.8); }
.dot.error { background: #ff5d7a; box-shadow: 0 0 8px #ff5d7a; }
.dot.offline { background: #64708c; }

.device-text {
  min-width: 0;
  flex: 1;
}

.device-text b {
  display: block;
  font-size: 13px;
  color: #dce9ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.device-text small {
  font-size: 11px;
  color: #7392c4;
}

.state {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 10px;
  color: #9fb7dd;
  background: rgba(120, 160, 220, 0.12);
  flex: none;
}

.state.running { color: #5ef2b8; background: rgba(94, 242, 184, 0.12); }
.state.idle { color: #ffd166; background: rgba(255, 209, 102, 0.12); }
.state.error { color: #ff5d7a; background: rgba(255, 93, 122, 0.14); }
.state.offline { color: #8c9ab4; background: rgba(100, 112, 140, 0.16); }

.empty {
  grid-column: 1 / -1;
  text-align: center;
  color: #6b86b3;
  font-size: 13px;
  padding: 20px 0;
}
</style>

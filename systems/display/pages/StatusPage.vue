<template>
  <section class="page status-page">
    <div class="dashboard-header">
      <h1 class="dashboard-title">设备状态</h1>
      <div class="header-actions">
        <span class="refresh-hint" :class="{ stale }">{{ lastUpdatedText }}</span>
        <button class="refresh-btn" @click="refresh">刷新</button>
      </div>
    </div>

    <div class="stats-bar">
      <div class="stat-item">
        <div class="stat-icon total">&#128197;</div>
        <div class="stat-info">
          <div class="stat-num">{{ summary.dayCount || 0 }}</div>
          <div class="stat-label">统计天数</div>
        </div>
      </div>
      <div class="stat-item">
        <div class="stat-icon running">&#128421;</div>
        <div class="stat-info">
          <div class="stat-num">{{ summary.deviceCount || 0 }}</div>
          <div class="stat-label">设备数</div>
        </div>
      </div>
      <div class="stat-item">
        <div class="stat-icon warning">&#9201;</div>
        <div class="stat-info">
          <div class="stat-num">{{ formatDuration(summary.power_on_seconds) }}</div>
          <div class="stat-label">开机总时长</div>
        </div>
      </div>
      <div class="stat-item">
        <div class="stat-icon offline">&#128200;</div>
        <div class="stat-info">
          <div class="stat-num">{{ formatRate(summary.utilization_rate) }}</div>
          <div class="stat-label">平均稼动率</div>
        </div>
      </div>
    </div>

    <!-- 状态颜色图例：整个页面只在顶部说明一次，进度条下方不再重复标记 -->
    <div class="status-legend">
      <span class="legend-title">状态说明</span>
      <span v-for="item in STATUS_META" :key="item.key" class="legend-item">
        <i class="legend-bar" :style="{ background: item.color }"></i>{{ item.label }}
      </span>
      <span class="legend-scale">进度条以 24 小时为基准</span>
    </div>

    <div class="tech-data-container">
      <div class="filter-bar">
        <div class="filter-group">
          <label>开始日期</label>
          <input v-model="filter.startDate" type="date" />
        </div>
        <div class="filter-group">
          <label>结束日期</label>
          <input v-model="filter.endDate" type="date" />
        </div>
        <div class="filter-group">
          <label>设备</label>
          <select v-model="filter.device">
            <option value="">全部设备</option>
            <option v-for="d in deviceList" :key="d.device_code" :value="d.device_code">
              {{ d.device_code }} {{ d.device_name }}
            </option>
          </select>
        </div>
        <button class="btn-search" @click="loadData">查询</button>
        <button class="btn-reset" @click="resetFilter">重置</button>
        <div class="quick-range">
          <button
            v-for="item in QUICK_RANGES"
            :key="item.days"
            class="quick-btn"
            :class="{ active: item.days === rangeDays }"
            @click="setRange(item.days)"
          >{{ item.label }}</button>
        </div>
      </div>

      <div v-if="loading" class="page-hint">数据加载中…</div>
      <div v-else-if="loadError" class="page-hint error">{{ loadError }}</div>

      <div v-else class="day-list">
        <article v-for="day in dayGroups" :key="day.date" class="day-card">
          <header class="day-head">
            <span class="day-date">{{ day.date }}</span>
            <span v-if="day.productionCount" class="day-badge" :title="`当日生产 ${day.productionCount} 件`">{{ day.productionCount }}</span>
            <span class="day-meta">开机 {{ formatDuration(day.powerOnSeconds) }}</span>
            <span class="day-rate" :class="rateLevel(day.utilizationRate)">{{ formatRate(day.utilizationRate) }}</span>
          </header>

          <div class="device-list">
            <div v-for="row in day.rows" :key="row.device_id" class="device-row">
              <div class="bar-area">
                <!-- 只有选「全部设备」时才标设备编号，默认单设备不再重复机器名称 -->
                <div v-if="!filter.device" class="bar-device">{{ row.device_code }}</div>
                <div class="bar">
                  <span
                    v-for="seg in rowSegments(row)"
                    :key="seg.key"
                    class="seg"
                    :class="seg.status"
                    :style="{ left: seg.left + '%', width: seg.width + '%' }"
                    :title="`${seg.label} ${formatDuration(seg.seconds)}（占全天 ${seg.percent}%）`"
                  ></span>
                </div>
                <div class="hour-axis">
                  <span
                    v-for="h in HOURS"
                    :key="h"
                    class="hour-tick"
                    :class="{ major: h % 6 === 0 }"
                    :style="hourStyle(h)"
                  >{{ h }}</span>
                </div>
                <div v-if="row.no_data" class="bar-info">
                  <span class="no-data">无状态记录（按关机计）</span>
                </div>
              </div>
            </div>
          </div>
        </article>

        <p v-if="!dayGroups.length" class="page-hint">所选区间暂无设备状态数据</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { apiGet } from '../../shared/api';
import { loadPageState, savePageState } from '../../shared/usePageState';
import { useAutoRefresh } from '../../shared/useAutoRefresh';

const props = defineProps({
  active: { type: Boolean, default: false },
});

// 状态顺序即进度条与图例顺序：生产 → 待机 → 报警 → 关机
// 采集端目前只上报运行 / 待机 / 报警 / 离线，预警不再单独呈现；
// 历史事件里残留的 warning 统一按待机（黄色）显示，避免进度条出现图例外的颜色
const STATUS_META = [
  { key: 'running', label: '运行', color: '#5ef2b8' },
  { key: 'idle', label: '待机', color: '#ffd166' },
  { key: 'error', label: '报警', color: '#ff5d7a' },
  { key: 'offline', label: '关机', color: '#64708c' },
];

// 状态归并：warning 并入 idle（原「预警」口径）
const STATUS_ALIAS = { warning: 'idle' };
const STATUS_MERGE = { idle: ['idle', 'warning'] };

function displayStatus(status) {
  const key = String(status || '').toLowerCase();
  return STATUS_ALIAS[key] || key;
}

const QUICK_RANGES = [
  { days: 0, label: '今天' },
  { days: 6, label: '近7天' },
  { days: 29, label: '近30天' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDays(dateText, days) {
  const [y, m, d] = String(dateText).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

const today = formatDate(new Date());
const defaultRange = { startDate: addDays(today, -6), endDate: today };

const filter = ref({ ...defaultRange, device: '' });
const rows = ref([]);
const deviceList = ref([]);
const summary = ref({});
const loading = ref(false);
const loadError = ref('');

// 当前区间跨度，用于高亮快捷按钮
const rangeDays = computed(() => {
  const start = new Date(`${filter.value.startDate}T00:00:00`);
  const end = new Date(`${filter.value.endDate}T00:00:00`);
  const diff = Math.round((end - start) / 86400000);
  return Number.isFinite(diff) && diff >= 0 ? diff : -1;
});

// 按天分组，天与设备都按倒序/编码排序，便于历史回溯
const dayGroups = computed(() => {
  const map = new Map();
  rows.value.forEach((row) => {
    if (!map.has(row.stat_date)) map.set(row.stat_date, []);
    map.get(row.stat_date).push(row);
  });

  return [...map.entries()]
    .sort((a, b) => String(b[0]).localeCompare(String(a[0])))
    .map(([date, list]) => {
      const sorted = list.slice().sort((a, b) => String(a.device_code).localeCompare(String(b.device_code)));
      const powerOnSeconds = sorted.reduce((sum, row) => sum + (Number(row.power_on_seconds) || 0), 0);
      const productiveSeconds = sorted.reduce(
        (sum, row) => sum + (Number(row.running_seconds) || 0) + (Number(row.warning_seconds) || 0),
        0
      );
      return {
        date,
        rows: sorted,
        deviceCount: sorted.length,
        powerOnSeconds,
        productionCount: sorted.reduce((sum, row) => sum + (Number(row.production_count) || 0), 0),
        utilizationRate: powerOnSeconds > 0
          ? Number(((productiveSeconds / powerOnSeconds) * 100).toFixed(1))
          : 0,
      };
    });
});

function secondsOf(row, key) {
  return Number(row && row[`${key}_seconds`]) || 0;
}

// 展示时长：待机口径包含历史遗留的预警秒数
function displaySeconds(row, key) {
  const keys = STATUS_MERGE[key] || [key];
  return keys.reduce((sum, item) => sum + secondsOf(row, item), 0);
}

// 进度条基准：一整天 24 小时，条长固定占满屏宽，各状态按真实时间位置摆放
const DAY_SECONDS = 24 * 60 * 60;
const HOURS = Array.from({ length: 25 }, (_, i) => i);
const STATUS_LABEL_MAP = STATUS_META.reduce((map, item) => {
  map[item.key] = item.label;
  return map;
}, {});

// 小时刻度位置：0 点贴左边、24 点贴右边，其余居中于对应位置
function hourStyle(hour) {
  if (hour === 0) return { left: '0%' };
  if (hour === 24) return { left: '100%', transform: 'translateX(-100%)' };
  return { left: `${(hour / 24) * 100}%`, transform: 'translateX(-50%)' };
}

// 时间轴分段：优先使用后端回放的状态事件（真实时间位置）；
// 无事件数据时按日汇总比例从 0 点顺序堆叠兜底；无记录行整条按关机显示
function rowSegments(row) {
  const timeline = Array.isArray(row.timeline) ? row.timeline : [];
  if (timeline.length) {
    return timeline.map((seg, index) => {
      const seconds = Math.max(0, (Number(seg.end) || 0) - (Number(seg.start) || 0));
      const status = displayStatus(seg.status);
      return {
        key: `${status}-${index}`,
        status,
        label: STATUS_LABEL_MAP[status] || status,
        left: ((Number(seg.start) || 0) / DAY_SECONDS) * 100,
        width: Math.max(0.12, (seconds / DAY_SECONDS) * 100),
        seconds,
        percent: Math.round((seconds / DAY_SECONDS) * 1000) / 10,
      };
    });
  }

  if (row.no_data) {
    return [{
      key: 'offline-fill',
      status: 'offline',
      label: '关机',
      left: 0,
      width: 100,
      seconds: DAY_SECONDS,
      percent: 100,
    }];
  }

  let offset = 0;
  const stacked = [];
  STATUS_META.forEach((item) => {
    const seconds = displaySeconds(row, item.key);
    if (!seconds) return;
    const width = (seconds / DAY_SECONDS) * 100;
    stacked.push({
      key: `${item.key}-${stacked.length}`,
      status: item.key,
      label: item.label,
      left: offset,
      width,
      seconds,
      percent: Math.round((seconds / DAY_SECONDS) * 1000) / 10,
    });
    offset += width;
  });
  return stacked;
}

function formatDuration(value) {
  const totalMinutes = Math.round(Math.max(0, Number(value) || 0) / 60);
  if (totalMinutes <= 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours}h${minutes}m`;
  return hours ? `${hours}h` : `${minutes}m`;
}

function formatRate(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0%';
  return `${Number(num.toFixed(1))}%`;
}

function rateLevel(value) {
  const num = Number(value) || 0;
  if (num >= 85) return 'good';
  if (num >= 60) return 'fair';
  return 'bad';
}

function setRange(days) {
  filter.value.endDate = today;
  filter.value.startDate = addDays(today, -days);
  refresh();
}

function resetFilter() {
  // 重置回到「默认聚焦第一台启用设备」的初始口径，而不是切到全部设备
  filter.value = { ...defaultRange, device: defaultDeviceCode() };
  refresh();
}

function defaultDeviceCode() {
  return deviceList.value.length ? String(deviceList.value[0].device_code || '') : '';
}

async function loadDevices() {
  try {
    const data = await apiGet('/api/devices/options');
    deviceList.value = (data || []).filter((d) => Number(d.is_active) === 1);
  } catch (e) {
    console.error('加载设备失败', e);
  }
}

async function loadData({ signal } = {}) {
  const firstLoad = !rows.value.length;
  if (firstLoad) loading.value = true;
  loadError.value = '';
  try {
    const params = new URLSearchParams();
    params.set('startDate', filter.value.startDate);
    params.set('endDate', filter.value.endDate);
    if (filter.value.device) params.set('device', filter.value.device);
    // fill=1：没有状态数据的设备日期补灰色关机条
    params.set('fill', '1');
    // timeline=1：返回按事件回放的 24 小时时间轴分段（见后端 buildStatusTimeline）
    params.set('timeline', '1');

    const data = await apiGet(`/api/status/daily?${params.toString()}`, { signal });
    rows.value = data.data || [];
    summary.value = data.summary || {};
  } catch (e) {
    // 首屏失败才清空并提示；轮询失败保留旧数据，由「更新于」标红提示过期
    if (firstLoad) {
      loadError.value = `加载失败：${e.message}（请检查服务是否正常）`;
      rows.value = [];
      summary.value = {};
    }
    throw e;
  } finally {
    if (firstLoad) loading.value = false;
  }
}

// 设备状态页 60 秒刷新一次，保证当天进度条不会停在旧值
const { start, stop, refresh, lastUpdatedText, stale } = useAutoRefresh(loadData, {
  interval: 60000,
  pauseOnHidden: false, // 车间大屏常驻刷新
  onError: (e) => console.error('加载设备状态失败', e),
});

const STATE_KEY = 'status';
const savedState = loadPageState(STATE_KEY);
const savedDevice = savedState && savedState.filter ? String(savedState.filter.device || '') : '';
if (savedState && savedState.filter) filter.value = { ...filter.value, ...savedState.filter };

// 先确定默认设备再开始拉数据，避免首屏先按「全部设备」刷一遍再跳变
async function activate() {
  await loadDevices();
  // 无历史选择时默认聚焦第一台启用设备；有历史选择（含「全部设备」）则沿用
  if (!savedDevice && !filter.value.device) filter.value.device = defaultDeviceCode();
  start();
}

watch(
  filter,
  () => {
    savePageState(STATE_KEY, { filter: filter.value });
  },
  { deep: true }
);

watch(
  () => props.active,
  (val) => {
    if (!val) {
      stop();
      return;
    }
    activate();
  }
);

onMounted(() => {
  if (props.active) activate();
});
</script>

<style scoped>
/* 筛选栏压缩：标签与输入框同一行，整体高度更矮（只影响本页） */
.status-page .filter-bar {
  padding: 10px 14px;
  gap: 10px;
  align-items: center;
  border-radius: 8px;
  margin-bottom: 12px;
}

.status-page .filter-group {
  flex-direction: row;
  align-items: center;
  gap: 6px;
}

.status-page .filter-group label {
  white-space: nowrap;
}

.status-page .filter-group select {
  min-width: 130px;
  padding: 6px 10px;
}

.status-page .filter-group input {
  min-width: 150px;
  padding: 6px 10px;
}

.status-page .filter-bar .btn-search,
.status-page .filter-bar .btn-reset {
  align-self: center;
  height: 34px;
  padding: 6px 18px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

/* 顶部状态图例：整页只出现一次，替代原来每根进度条下方的颜色标记 */
.status-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  margin-top: 10px;
  padding: 8px 14px;
  border: 1px solid rgba(90, 160, 255, 0.16);
  border-radius: 8px;
  background: rgba(16, 33, 78, 0.55);
  font-size: 13px;
  color: var(--text-secondary, #a8b7cc);
}

.legend-title {
  color: #dce9ff;
  font-weight: 600;
  letter-spacing: 1px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-bar {
  display: inline-block;
  width: 22px;
  height: 8px;
  border-radius: 2px;
}

.legend-scale {
  margin-left: auto;
  font-size: 12px;
  color: #7392c4;
}

.quick-range {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.quick-btn {
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 14px;
  border: 1px solid rgba(24, 144, 255, 0.3);
  background: rgba(24, 144, 255, 0.06);
  color: #8fb3ee;
  cursor: pointer;
  transition: all 0.2s ease;
}

.quick-btn:hover {
  border-color: #40a9ff;
  color: #40a9ff;
}

.quick-btn.active {
  background: rgba(24, 144, 255, 0.2);
  border-color: #40a9ff;
  color: #e6f2ff;
}

.day-list {
  display: flex;
  flex-direction: column;
  padding-bottom: 10px;
}

/* 每天一条：日期 + 记录数 + 稼动率，下方一条 24 小时时间轴，不再重复机器名称 */
.day-card {
  padding: 12px 0 6px;
  border-bottom: 1px solid rgba(90, 160, 255, 0.12);
}

.day-card:last-child {
  border-bottom: none;
}

.day-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 0 8px;
}

.day-date {
  font-size: 15px;
  font-weight: 600;
  color: #dce9ff;
  font-family: 'Bahnschrift', 'DIN Alternate', sans-serif;
  letter-spacing: 0.5px;
}

.day-badge {
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 12px;
  color: #a8b7cc;
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
}

.day-meta {
  font-size: 12px;
  color: var(--text-secondary, #8fa5c6);
}

.day-rate {
  margin-left: auto;
  font-size: 14px;
  font-weight: 600;
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
}

.device-list {
  display: flex;
  flex-direction: column;
}

.device-row {
  padding: 2px 0 8px;
}

.bar-area {
  min-width: 0;
}

.bar-device {
  margin-bottom: 3px;
  font-size: 11px;
  color: #7392c4;
}

/* 时间轴容器：分段按 left/width 绝对定位，空白处即当天未记录的时长 */
.bar {
  position: relative;
  height: 14px;
  border-radius: 3px;
  overflow: hidden;
  background: rgba(8, 20, 52, 0.75);
  box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(90, 160, 255, 0.14);
}

.seg {
  position: absolute;
  top: 0;
  bottom: 0;
  transition: left 0.4s ease, width 0.4s ease;
}

/* 颜色口径：运行=绿、待机=黄、报警=红、关机=灰 */
.seg.running { background: #5ef2b8; }
.seg.idle { background: #ffd166; }
.seg.error { background: #ff5d7a; }
.seg.offline { background: #64708c; }

.hour-axis {
  position: relative;
  height: 15px;
  margin-top: 3px;
}

.hour-tick {
  position: absolute;
  top: 0;
  font-size: 10px;
  color: #5f7695;
  font-family: 'Bahnschrift', 'DIN Alternate', monospace;
}

.hour-tick.major {
  font-size: 12px;
  color: #9db4d6;
}

.bar-info {
  margin-top: 4px;
  font-size: 11px;
  color: #7f96b8;
}

.no-data {
  color: #6b86b3;
}

.day-rate.good { color: #5ef2b8; }
.day-rate.fair { color: #ffd166; }
.day-rate.bad { color: #ff5d7a; }
</style>

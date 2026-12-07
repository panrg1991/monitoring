<template>
  <div v-if="task" class="task-card" :class="{ compact, highlight }">
    <template v-if="!compact">
      <div class="field">
        <label>任务编号</label>
        <b class="code">{{ task.plan_code || '—' }}</b>
      </div>
      <div class="field">
        <label>状态</label>
        <span class="status" :class="task.status">{{ statusText }}</span>
      </div>
      <div class="field">
        <label>产品型号</label>
        <b>{{ task.product_model || '—' }}</b>
      </div>
      <div class="field">
        <label>设备</label>
        <b>{{ task.device_code || '—' }}</b>
      </div>
      <div class="field">
        <label>计划数量</label>
        <b>{{ formatNumber(task.plan_count) }}</b>
      </div>
      <div class="field">
        <label>完成数量</label>
        <b>{{ task.actual_count === undefined ? '—' : formatNumber(task.actual_count) }}</b>
      </div>
      <div class="field">
        <label>还需完成</label>
        <b>{{ task.remaining_count === undefined ? '—' : formatNumber(task.remaining_count) }}</b>
      </div>
      <div class="field">
        <label>计划开始</label>
        <b>{{ shortTime(task.start_time) }}</b>
      </div>
      <div class="field">
        <label>实际开始</label>
        <b>{{ shortTime(task.started_at) || '—' }}</b>
      </div>
    </template>

    <template v-else>
      <div class="compact-row">
        <span class="compact-device">{{ task.device_code || '—' }}</span>
        <b class="compact-code">{{ task.plan_code }}</b>
        <span class="compact-model">{{ task.product_model || '—' }}</span>
        <span class="status" :class="task.status">{{ statusText }}</span>
      </div>
      <div class="compact-row sub">
        <span class="compact-count">
          {{ hasProgress ? `完成 ${formatNumber(task.actual_count)} / ${formatNumber(task.plan_count)}` : `计划 ${formatNumber(task.plan_count)}` }}
        </span>
        <span v-if="hasProgress" class="compact-rest">还需 {{ formatNumber(task.remaining_count) }}</span>
        <span class="compact-time">{{ shortTime(task.start_time) }}</span>
      </div>
    </template>
  </div>
  <div v-else class="task-empty">暂无当前任务</div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  task: { type: Object, default: null },
  compact: { type: Boolean, default: false },
  highlight: { type: Boolean, default: false },
});

const statusText = computed(() => {
  const map = { running: '进行中', paused: '已暂停', draft: '起草', issued: '已下达' };
  return map[props.task && props.task.status] || '—';
});

// 执行中 / 暂停的计划带实际完成数，用于展示「已完成 / 还需完成」
const hasProgress = computed(() => !!(props.task && props.task.actual_count !== undefined));

function formatNumber(value) {
  return String(Number(value) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function shortTime(value) {
  const text = String(value || '');
  return text.length >= 16 ? text.slice(0, 16) : text;
}
</script>

<style scoped>
.task-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 18px;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(18, 38, 92, 0.42);
  border: 1px solid rgba(90, 160, 255, 0.14);
  height: 100%;
  align-content: start;
}

.field {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.field label {
  flex: none;
  font-size: 12px;
  color: #7292c4;
  letter-spacing: 1px;
}

.field b {
  font-size: 13px;
  color: #dbe9ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.field b.code {
  color: #8fe6ff;
  font-family: 'Bahnschrift', 'Microsoft YaHei', sans-serif;
}

.status {
  font-size: 12px;
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(94, 242, 184, 0.12);
  color: #5ef2b8;
}

.status.paused { background: rgba(255, 209, 102, 0.14); color: #ffd166; }
.status.draft,
.status.issued { background: rgba(124, 140, 255, 0.14); color: #a5b4ff; }

.task-card.compact {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: auto;
  padding: 7px 10px;
}

.compact-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.compact-row.sub {
  font-size: 11px;
}

.compact-device {
  flex: none;
  font-size: 12px;
  color: #9fb7dd;
  font-family: 'Bahnschrift', 'Microsoft YaHei', sans-serif;
}

.compact-code {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #8fe6ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compact-model {
  font-size: 11px;
  color: #a9bde0;
  flex: none;
}

.compact-count {
  font-size: 11px;
  color: #ffd166;
  flex: none;
  font-family: 'Bahnschrift', sans-serif;
}

.compact-rest {
  font-size: 11px;
  color: #8fb3ee;
  flex: none;
  font-family: 'Bahnschrift', sans-serif;
}

.compact-time {
  font-size: 11px;
  color: #7392c4;
  flex: none;
  margin-left: auto;
}

.task-card.compact .status {
  font-size: 11px;
  padding: 0 7px;
  flex: none;
}

.task-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5f7cab;
  font-size: 13px;
  border: 1px dashed rgba(90, 160, 255, 0.18);
  border-radius: 6px;
  min-height: 80px;
}
</style>

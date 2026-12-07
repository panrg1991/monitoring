<template>
  <section class="panel alarm-panel">
    <header class="panel-head">
      <span class="bar"></span>
      <h2>报警信息</h2>
      <em>Alarm Information</em>
      <span class="count" v-if="alarms.length">{{ alarms.length }}</span>
    </header>

    <div class="alarm-list">
      <div v-for="(item, index) in alarms.slice(0, 8)" :key="index" class="alarm-item" :class="item.level">
        <span class="time">{{ shortTime(item.time) }}</span>
        <span class="source">{{ item.source }}</span>
        <div class="content">
          <b>{{ item.title }}</b>
          <p>{{ item.message }}</p>
        </div>
      </div>
      <div v-if="!alarms.length" class="alarm-empty">
        <span>✓</span>
        <p>暂无报警信息</p>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  alarms: { type: Array, default: () => [] },
});

function shortTime(value) {
  const text = String(value || '');
  return text.length >= 16 ? text.slice(11, 16) : text;
}
</script>

<style scoped>
.alarm-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.count {
  margin-left: auto;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: rgba(255, 93, 122, 0.16);
  color: #ff8ba0;
  font-size: 12px;
  text-align: center;
  line-height: 20px;
}

.alarm-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.alarm-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 6px;
  background: rgba(20, 40, 96, 0.45);
  border-left: 3px solid #ffd166;
}

.alarm-item.error {
  border-left-color: #ff5d7a;
  background: rgba(90, 24, 52, 0.35);
}

.time {
  font-size: 11px;
  color: #7f9ccc;
  flex: none;
  font-family: 'Bahnschrift', sans-serif;
}

.source {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 8px;
  background: rgba(120, 160, 220, 0.14);
  color: #9fb7dd;
  flex: none;
}

.content {
  min-width: 0;
}

.content b {
  display: block;
  font-size: 12px;
  color: #ffd9a8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.content p {
  margin: 1px 0 0;
  font-size: 11px;
  color: #a9bde0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.alarm-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: #5f7cab;
}

.alarm-empty span {
  font-size: 26px;
  color: #3f6ea8;
}

.alarm-empty p {
  font-size: 12px;
  margin: 0;
}
</style>

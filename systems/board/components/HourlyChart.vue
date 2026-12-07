<template>
  <section class="panel hourly-panel">
    <header class="panel-head">
      <span class="bar"></span>
      <h2>小时产量</h2>
      <em>Hourly Output</em>
      <span class="total">近 12 小时 {{ total }}</span>
    </header>

    <div class="chart">
      <div class="grid-lines">
        <i v-for="n in 3" :key="n"></i>
      </div>
      <div class="bars">
        <div v-for="(item, index) in bars" :key="index" class="bar-wrap">
          <span v-if="item.count > 0" class="bar-value">{{ item.count }}</span>
          <div class="bar" :style="{ height: item.height + '%' }"></div>
          <span class="bar-label">{{ item.hour }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  hours: { type: Array, default: () => [] },
});

const bars = computed(() => {
  const list = (props.hours || []).slice(-12);
  const max = Math.max(1, ...list.map((item) => Number(item.count) || 0));
  return list.map((item) => {
    const count = Number(item.count) || 0;
    return {
      hour: item.hour,
      count,
      height: count > 0 ? Math.max(6, Math.round((count / max) * 100)) : 2,
    };
  });
});

const total = computed(() => bars.value.reduce((sum, item) => sum + item.count, 0));
</script>

<style scoped>
.hourly-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.total {
  margin-left: auto;
  font-size: 12px;
  color: #8fb3ee;
}

.chart {
  position: relative;
  flex: 1;
  min-height: 0;
  margin-top: 8px;
  padding: 8px 4px 0;
}

.grid-lines {
  position: absolute;
  inset: 8px 4px 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.grid-lines i {
  display: block;
  height: 1px;
  background: rgba(120, 170, 255, 0.12);
}

.bars {
  position: relative;
  height: 100%;
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding-bottom: 22px;
  box-sizing: border-box;
}

.bar-wrap {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  position: relative;
  min-width: 0;
}

.bar {
  width: 70%;
  max-width: 26px;
  border-radius: 3px 3px 0 0;
  background: linear-gradient(180deg, #6ff3ff 0%, #2e86ff 100%);
  box-shadow: 0 0 12px rgba(56, 232, 255, 0.35);
  transition: height 0.5s ease;
}

.bar-value {
  font-size: 11px;
  color: #a9e9ff;
  margin-bottom: 3px;
  font-family: 'Bahnschrift', sans-serif;
}

.bar-label {
  position: absolute;
  bottom: 0;
  font-size: 10px;
  color: #7191c4;
  transform: scale(0.9);
  white-space: nowrap;
}
</style>

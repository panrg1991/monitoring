<template>
  <div class="gauge">
    <div class="gauge-ring" :style="ringStyle">
      <div class="gauge-inner">
        <strong>{{ display }}</strong>
        <span>{{ unit }}</span>
      </div>
    </div>
    <div class="gauge-label">{{ label }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  label: { type: String, default: '' },
  value: { type: Number, default: 0 },
  unit: { type: String, default: '%' },
  color: { type: String, default: '#38e8ff' },
});

const safeValue = computed(() => {
  const n = Number(props.value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
});

const display = computed(() => {
  const n = safeValue.value;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
});

const ringStyle = computed(() => ({
  background: `conic-gradient(${props.color} 0% ${safeValue.value}%, rgba(120, 170, 255, 0.12) ${safeValue.value}% 100%)`,
}));
</script>

<style scoped>
.gauge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.gauge-ring {
  width: clamp(92px, 9vw, 132px);
  height: clamp(92px, 9vw, 132px);
  border-radius: 50%;
  padding: 8px;
  box-shadow: 0 0 24px rgba(56, 232, 255, 0.18), inset 0 0 18px rgba(56, 232, 255, 0.12);
  position: relative;
}

.gauge-ring::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 1px dashed rgba(120, 180, 255, 0.22);
}

.gauge-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 40%, #14235c 0%, #0a1236 70%);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  box-sizing: border-box;
}

.gauge-inner strong {
  font-size: clamp(20px, 2.1vw, 30px);
  color: #eaf6ff;
  letter-spacing: 1px;
  text-shadow: 0 0 14px rgba(56, 232, 255, 0.55);
  font-family: 'Bahnschrift', 'DIN Alternate', 'Microsoft YaHei', sans-serif;
}

.gauge-inner span {
  font-size: 12px;
  color: #7fa8e8;
  margin-left: 2px;
}

.gauge-label {
  font-size: 13px;
  letter-spacing: 2px;
  color: #8fb3ee;
}
</style>

import { createApp } from 'vue';
import DisplayApp from './DisplayApp.vue';
import { setClientApp, installTelemetry } from '../shared/telemetry';
import '../../css/style.css';

const app = createApp(DisplayApp);
// 车间看板操作留痕：日志写入 display-operate.log / display-error.log
setClientApp('display');
installTelemetry(app);
app.mount('#app');

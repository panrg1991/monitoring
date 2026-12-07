import { createApp } from 'vue';
import AdminApp from './AdminApp.vue';
import { setClientApp, installTelemetry } from '../shared/telemetry';
import '../../css/style.css';

const app = createApp(AdminApp);
// 后台操作留痕：请求头携带来源，日志写入 admin-operate.log / admin-error.log
setClientApp('admin');
installTelemetry(app);
app.mount('#app');

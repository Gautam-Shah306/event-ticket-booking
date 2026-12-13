import 'dotenv/config';
import { createApp } from './app';
import { parseEnv } from './config/env';

const env = parseEnv();
const app = createApp({ corsOrigin: env.CORS_ORIGIN });

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT}`);
});

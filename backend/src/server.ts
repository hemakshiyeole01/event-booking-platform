import { app } from './app';
import { env } from './lib/env';

app.listen(env.port, () => {
  console.log(`ARTHAUS API running on http://localhost:${env.port}`);
});
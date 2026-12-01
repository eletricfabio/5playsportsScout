import { createApiApp } from '../server/app.ts';

const app = createApiApp({ attachErrorHandler: true });

export default app;

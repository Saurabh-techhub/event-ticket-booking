import { createApp } from './app';
import { createDb } from './db';

const app = createApp(createDb(process.env.DB_PATH ?? 'app.db'));
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => console.log(`API running on http://localhost:${port}`));
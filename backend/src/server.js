import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => console.log(`CivicLoop API listening on port ${config.port}`));

#!/usr/bin/env node
// The emulator reads functions/.env.local in place of .env. With these made-up values, a test can never reach the real calendar.
// The file is made here and not committed: the QA script refuses each .env file.
import { writeFileSync } from 'node:fs';

writeFileSync(new URL('../functions/.env.local', import.meta.url), 'CALENDAR_ID=none@example.com\nCALENDAR_SERVICE_ACCOUNT=none@example.com\n');

import { z } from 'zod';

// zod can build faster checks from text at run time. The server's Content Security Policy forbids that, so it should not try.
// Import this before anything that checks data.
z.config({ jitless: true });

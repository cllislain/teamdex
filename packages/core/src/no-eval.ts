import { z } from 'zod';

// zod can build faster checks from text at run time. The server's Content Security Policy forbids that, so it should not try.
// First in the core, and the core comes first in every pack, so it is set before anything is checked.
z.config({ jitless: true });

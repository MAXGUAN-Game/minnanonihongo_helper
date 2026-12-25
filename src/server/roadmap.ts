import type { FastifyInstance } from 'fastify';
import { readFile, rename, open, unlink } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { roadmapStateSchema, type RoadmapDocument } from '../shared/roadmap';
import { ApiError } from './schemas';

// Independent of learning SQLite. A stale browser cannot overwrite a newer progress state.
export function registerRoadmap(app: FastifyInstance, dataDir: string) {
  const filename = path.join(dataDir, 'roadmap-progress.json');
  let pending: Promise<unknown> = Promise.resolve();

  async function read(): Promise<RoadmapDocument> {
    try {
      const value = JSON.parse(await readFile(filename, 'utf8'));
      const state = roadmapStateSchema.parse(value.state);
      const revision = createHash('sha256').update(JSON.stringify(state)).digest('hex');
      if (revision !== value.revision) throw new Error('Roadmap checksum mismatch');
      return { revision, state };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { revision: null, state: null };
      throw error;
    }
  }

  app.get('/api/roadmap', async () => {
    await pending;
    return read();
  });

  app.put('/api/roadmap', async request => {
    const input = z.object({
      revision: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
      state: roadmapStateSchema,
    }).strict().parse(request.body);

    const operation = pending.then(async () => {
      const current = await read();
      const revision = createHash('sha256').update(JSON.stringify(input.state)).digest('hex');
      if (current.revision === revision) return current;
      if (current.revision !== input.revision || (current.state?.version === 2 && input.state.version === 1)) {
        throw new ApiError(409, 'ROADMAP_CONFLICT', '四象限已有更新，请刷新后重试。');
      }
      const temporary = `${filename}.${randomUUID()}.tmp`;
      try {
        const file = await open(temporary, 'wx', 0o600);
        try {
          await file.writeFile(JSON.stringify({ revision, state: input.state }));
          await file.sync();
        } finally {
          await file.close();
        }
        await rename(temporary, filename);
      } finally {
        await unlink(temporary).catch(error => {
          if (error.code !== 'ENOENT') throw error;
        });
      }
      return { revision, state: input.state } satisfies RoadmapDocument;
    });

    pending = operation.catch(() => {});
    return operation;
  });

  app.addHook('onClose', async () => {
    await pending;
  });
}

type Job = { id: number; frames: number; drawn: number; isAhead: boolean };
export type FrameToDraw = { id: number; index: number; isLast: boolean };

export const createDrawQueue = () => {
  let jobs: Job[] = [];
  return {
    add: (id: number, frames: number, isAhead = false): void => {
      jobs.push({ id, frames, drawn: 0, isAhead });
    },
    hurry: (id: number): void => {
      for (const job of jobs) if (job.id === id) job.isAhead = false;
    },
    drop: (id: number): void => {
      jobs = jobs.filter((job) => job.id !== id);
    },
    next: (): FrameToDraw | null => {
      const neededNow = jobs.filter(({ isAhead }) => !isAhead);
      const job = neededNow.find(({ drawn }) => drawn === 0) ?? neededNow[0] ?? jobs[0];
      if (!job) return null;
      const index = job.drawn;
      job.drawn += 1;
      const isLast = job.drawn === job.frames;
      if (isLast) jobs = jobs.filter((other) => other !== job);
      return { id: job.id, index, isLast };
    },
  };
};

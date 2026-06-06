import { RoastEngine } from './engine';
import { getBeanById } from '@/lib/beans/profiles';
import type { WorkerInMessage, WorkerOutMessage } from './types';

let engine: RoastEngine | null = null;

self.onmessage = (e: MessageEvent<WorkerInMessage>) => {
  const msg = e.data;

  if (msg.type === 'start') {
    const bean = getBeanById(msg.beanId);
    if (!bean) return;

    engine = new RoastEngine(bean, msg.preheatTemp, msg.controls);

    engine.onTick = (state) => {
      const out: WorkerOutMessage = { type: 'tick', state };
      self.postMessage(out);
    };

    engine.onEvent = (event, time, temp) => {
      const out: WorkerOutMessage = { type: 'event', event, time, temp };
      self.postMessage(out);
    };

    engine.onDropped = (state) => {
      const out: WorkerOutMessage = { type: 'dropped', state };
      self.postMessage(out);
    };

    engine.start();
    return;
  }

  if (!engine) return;

  switch (msg.type) {
    case 'controls':
      engine.setControls(msg.controls);
      break;
    case 'drop':
      engine.drop();
      break;
    case 'pause':
      engine.pause();
      break;
    case 'resume':
      engine.resume();
      break;
    case 'reset':
      engine.stop();
      engine = null;
      break;
  }
};

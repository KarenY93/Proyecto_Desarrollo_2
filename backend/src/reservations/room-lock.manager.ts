import { Injectable } from '@nestjs/common';

/**
 * Per-room asynchronous mutex to prevent race conditions when two or more
 * reservation requests target the same room concurrently (RF-09).
 *
 * Operations on different rooms execute in parallel; operations on the same
 * room are strictly serialized until the active critical section finishes.
 */
@Injectable()
export class RoomLockManager {
  private readonly locks = new Map<string, Promise<void>>();

  async withRoomLock<T>(roomId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(roomId) ?? Promise.resolve();

    let releaseCurrent!: () => void;
    const current = new Promise<void>((resolve) => {
      releaseCurrent = resolve;
    });

    const tail = previous.then(() => current);
    this.locks.set(roomId, tail);

    await previous;
    try {
      return await task();
    } finally {
      releaseCurrent();
      if (this.locks.get(roomId) === tail) {
        this.locks.delete(roomId);
      }
    }
  }
}

import * as argon2 from 'argon2';

const MAX_CONCURRENT_HASHES = 4;
let activeHashes = 0;
const waitQueue: Array<() => void> = [];

async function acquireSlot(): Promise<void> {
  if (activeHashes < MAX_CONCURRENT_HASHES) {
    activeHashes++;
    return;
  }
  return new Promise<void>((resolve) => {
    waitQueue.push(() => {
      activeHashes++;
      resolve();
    });
  });
}

function releaseSlot(): void {
  activeHashes--;
  const next = waitQueue.shift();
  if (next) next();
}

export async function hashPassword(password: string): Promise<string> {
  await acquireSlot();
  try {
    return await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  } finally {
    releaseSlot();
  }
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  await acquireSlot();
  try {
    return await argon2.verify(hash, password);
  } finally {
    releaseSlot();
  }
}

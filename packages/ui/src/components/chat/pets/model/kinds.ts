import type { ModelKind } from './clips';
import { cloud, droplet, ghost, wisp } from './elementals';
import { bunny, cat, chick, dog } from './landAnimals';
import type { BuildPet } from './look';
import { bonsai, cactus, monstera, mushroom, snakePlant, sprout, succulent } from './plants';
import { alligator, axolotl, frog, hammerhead, penguin } from './waterAnimals';

export const KINDS = {
  cat, bunny, chick, frog, penguin, axolotl, hammerhead, alligator, dog,
  sprout, mushroom, cactus, monstera, snakePlant, succulent, bonsai,
  ghost, wisp, droplet, cloud,
} satisfies Record<ModelKind, BuildPet>;

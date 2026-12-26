import type { Piece } from '../score.ts';
import { morning, mountain } from './grieg.ts';
import { fate, moonlight, ode } from './beethoven.ts';
import { battle, serenade, turkish } from './mozart.ts';
import { BOXES } from './boxes.ts';
import { gymnopedie, largo, nocturne, spring, swan, tell, toccata } from './romance.ts';
import { danube } from './strauss.ts';
import { sugarplum, swanlake } from './tchaikovsky.ts';
import { valkyries } from './wagner.ts';

export const PIECES: Piece[] = [morning, danube, sugarplum, mountain, swanlake, valkyries, battle, turkish, serenade, fate, ode, moonlight, tell, swan, gymnopedie, largo, nocturne, spring, toccata, ...BOXES];
export { BOXES };

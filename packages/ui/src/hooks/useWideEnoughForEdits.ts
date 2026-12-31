import type React from 'react';

import { useWidthAtLeast } from './useWidthAtLeast';

const OPEN_EDITS_MIN_CHAT_WIDTH = 560;
const CLOSE_EDITS_BELOW_CHAT_WIDTH = 520;

export const useWideEnoughForEdits = (): [React.RefCallback<HTMLDivElement>, boolean] => useWidthAtLeast(OPEN_EDITS_MIN_CHAT_WIDTH, CLOSE_EDITS_BELOW_CHAT_WIDTH);

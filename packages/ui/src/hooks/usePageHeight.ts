import React from 'react';
import { z } from 'zod';
import { HTML_RENDER_MIN_HEIGHT, clampHtmlRenderHeight } from '@/components/chat/message/parts/htmlRender';
import { cancelWhenLayoutSettled, runWhenLayoutSettled } from '@/lib/layoutAnimation';
import { createMeasured } from '@/lib/measuredHeights';

type HeightAtWidth = { width: number; height: number };

const WIDTHS_PER_PAGE = 4;
const pageHeights = createMeasured<HeightAtWidth[]>(
    'openchamber.page-heights.v2',
    z.array(z.object({ width: z.number().nonnegative(), height: z.number().positive() })),
);

export function usePageHeight(partId: string, block: React.RefObject<HTMLElement | null>) {
    const [height, setHeight] = React.useState(() => pageHeights.get(partId)?.at(-1)?.height ?? HTML_RENDER_MIN_HEIGHT);
    const reported = React.useRef(height);

    React.useLayoutEffect(() => {
        const width = block.current?.clientWidth;
        const known = pageHeights.get(partId)?.find((entry) => entry.width === width);
        if (known) setHeight(known.height);
    }, [block, partId]);

    const save = React.useCallback(() => {
        const width = block.current?.clientWidth ?? 0;
        const others = (pageHeights.get(partId) ?? []).filter((entry) => entry.width !== width);
        pageHeights.set(partId, [...others, { width, height: reported.current }].slice(-WIDTHS_PER_PAGE));
    }, [block, partId]);
    React.useEffect(() => () => cancelWhenLayoutSettled(save), [save]);

    const report = React.useCallback((contentHeight: number) => {
        reported.current = clampHtmlRenderHeight(contentHeight);
        setHeight(reported.current);
        runWhenLayoutSettled(save);
    }, [save]);

    return [height, report] as const;
}

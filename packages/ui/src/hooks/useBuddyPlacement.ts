import React from 'react';

const COLUMN_NEEDS_PX = 56;
const NAMES_NEED_PX = 140;
const NARROW_CHAT_PX = 500;
const WIDTH_STEP_PX = 24;

const roomForBuddies = (chatWidth: number, textWidth: number, composerHeight: number) => {
  const free = (chatWidth - textWidth) / 2;
  return {
    beside: free >= COLUMN_NEEDS_PX,
    names: free >= NAMES_NEED_PX,
    narrow: chatWidth < NARROW_CHAT_PX,
    width: Math.floor(textWidth / WIDTH_STEP_PX) * WIDTH_STEP_PX,
    composerHeight: Math.round(composerHeight),
  };
};

type BuddyRoom = ReturnType<typeof roomForBuddies>;

const isSameRoom = (left: BuddyRoom, right: BuddyRoom): boolean => (
  left.beside === right.beside && left.names === right.names && left.narrow === right.narrow && left.width === right.width
  && left.composerHeight === right.composerHeight
);

export const useBuddyPlacement = () => {
  const [room, setRoom] = React.useState<BuddyRoom | null>(null);
  const [chat, setChat] = React.useState<HTMLElement | null>(null);
  const textColumnRef = React.useCallback((textColumn: HTMLElement | null) => {
    const composer = textColumn?.closest<HTMLElement>('[data-composer-slot]');
    if (!textColumn || !composer) return;
    const measure = () => {
      const { width, height } = composer.getBoundingClientRect();
      const next = roomForBuddies(width, textColumn.getBoundingClientRect().width, height);
      setRoom((held) => (held && isSameRoom(held, next) ? held : next));
    };
    setChat(textColumn.closest<HTMLElement>('[data-composer-bound]'));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(textColumn);
    observer.observe(composer);
    return () => observer.disconnect();
  }, []);
  return { room, chat, textColumnRef };
};

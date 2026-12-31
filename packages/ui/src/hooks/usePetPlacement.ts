import React from 'react';

const COLUMN_NEEDS_PX = 56;
const NAMES_NEED_PX = 140;
const NARROW_CHAT_PX = 500;
const WIDTH_STEP_PX = 24;

const roomForPets = (chatWidth: number, textWidth: number, composerHeight: number) => {
  const free = (chatWidth - textWidth) / 2;
  return {
    beside: free >= COLUMN_NEEDS_PX,
    names: free >= NAMES_NEED_PX,
    narrow: chatWidth < NARROW_CHAT_PX,
    width: Math.floor(textWidth / WIDTH_STEP_PX) * WIDTH_STEP_PX,
    composerHeight: Math.round(composerHeight),
  };
};

type PetRoom = ReturnType<typeof roomForPets>;

const isSameRoom = (left: PetRoom, right: PetRoom): boolean => (
  left.beside === right.beside && left.names === right.names && left.narrow === right.narrow && left.width === right.width
  && left.composerHeight === right.composerHeight
);

export const usePetPlacement = () => {
  const [room, setRoom] = React.useState<PetRoom | null>(null);
  const [chat, setChat] = React.useState<HTMLElement | null>(null);
  const textColumnRef = React.useCallback((textColumn: HTMLElement | null) => {
    const composer = textColumn?.closest<HTMLElement>('[data-composer-slot]');
    if (!textColumn || !composer) return;
    const measure = () => {
      const { width, height } = composer.getBoundingClientRect();
      const next = roomForPets(width, textColumn.getBoundingClientRect().width, height);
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

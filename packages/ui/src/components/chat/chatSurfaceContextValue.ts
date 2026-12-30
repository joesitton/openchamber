import React from 'react';

export type ChatSurfaceMode = 'default' | 'mini-chat' | 'peek' | 'home';

export const ChatSurfaceContext = React.createContext<ChatSurfaceMode>('default');

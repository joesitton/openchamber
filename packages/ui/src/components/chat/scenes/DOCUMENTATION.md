# Chat scenes

Animated backgrounds behind the main chat: snow, rain, orbits and more. One scene for every chat, off by default, picked under Scene in the chat view menu (`ChatViewPill`).

## Ownership

- `sceneIds.ts` names the scenes, strengths and densities, and says which scenes a density applies to: every one but Aurora. The settings are `chatScene`, `chatSceneStrength` and `chatSceneDensity` (`lib/settings/chatSceneFields.ts`); the server repeats the values in `settings-chat-enums.ts`.
- `scene.ts` is the contract. A scene steps, draws, optionally draws on the composer's edge, and reacts to a send.
- One file per scene exports `createScene`. `loadScene.ts` imports it when it is picked or the picker shows its picture, so none of them is in the startup code.
- `runScene.ts` owns the canvas: size, frame timing, the fade behind the text, the ripple and what the scene knows about the chat.
- `sceneFade.ts` computes the fade across the width for one place that holds text. The message column has one from top to bottom. The Work Status column has another that ends below its last card, so the open space under the cards shows the scene.
- `ChatSceneLayer.tsx` holds the canvas, and `hooks/useChatSceneRun.ts` decides when a scene runs. `SceneMenu.tsx` is the picker; `hooks/useScenePicture.ts` draws its pictures on a stage larger than the picture, because at the picture's own size the sparse scenes hold a handful of specks. Options that do not apply are disabled and not removed, so the menu keeps its size.
- `sync/message-sent.ts` tells a scene about a send. It runs on the way to sending, so a listener that throws is logged and never stops the message.

## The stage

- `liveliness` is 0 while the chat is idle and eases to 1 while a turn runs.
- `density` is the share of its usual particles a scene creates.
- `lane` is the text column. `ledge` is the composer's top edge, for scenes that land on it; `drawOnLedge` draws after the fade, at full strength.
- `crowd` creates one particle per given area up to a cap. `fading` keeps the given share per 30 fps frame, whatever the real frame time.

## Invariants

- `MainLayout` mounts the layer in place of `ThemeBackdrop`, so a scene replaces a theme's picture, and Off brings the picture back. The theme's own chat fill moves under the canvas (`[data-chat-scene]` in `design-system.css`).
- Only the main chat on wide layouts has a scene. Phones, the mini chat, chats in side panels and VS Code do not mount the layer, and VS Code's menu has no Scene entry.
- A scene stops while the window is hidden or has been without focus for a minute, under Settings, and under a full page. Desktop windows run without background throttling, so the visibility check alone would not stop it.
- Reduced motion draws one still picture. It never reacts and never collects snow, but twice a second it checks whether the text moved and only then fades the picture again.
- `stop()` is final. React can still call a stopped run in the same commit, and a restarted loop would draw over the next scene.
- Chats without a composer, such as a subagent's, dim the scene across the whole width, because the composer's box stands for the text column.
- A scene reads `stage` on every step and never keeps a copy: the size, the composer and the pointer change in place. The density is the exception: it is read when the scene is built. A scene is built again only when the density changes or the chat's area changes by half or more.
- Particle counts are capped, and the cap scales with the density, so a very large window costs no more than a large one.

## Decisions

### Why the text column is dimmed and not covered

A panel behind the text would look like a second card inside the chat. Fading the scene there keeps the message layout as it is. Normal strength, the strongest, holds small grey text at 4.5:1 at every density, measured from the canvas behind the text in the default light and dark themes. The closest is gravity at Dense in the light theme, 4.54:1. Measure again after changing a scene's colors or `shownAt`: snow and gravity are the brightest and set the limit.

### Why a timer drives the frames

A `requestAnimationFrame` loop wakes the compositor at the screen's full rate even when every other frame is skipped. The timer asks for a frame only when one will be drawn.

### How the scenes stay cheap

- Aurora draws at a sixth of the size and scales up. The blur is the look, and it costs a thirty-sixth of the pixels.
- Galaxy sorts its stars by color, so the fill style changes four times a frame and not once per star.
- Rain reuses fixed pools of splashes, so a downpour allocates nothing.
- Constellations compares every pair of stars, so its cap matters most.
- The fade under the status cards ends in thin strips, because a canvas gradient runs one way only. It comes on top of the text's fade, so it only takes what that one left.

### Why the composer's place is measured on a timer

The composer moves without changing size, for example when a question opens above it, and no observer reports that. Reading it twice a second at the start of a frame costs less than following every cause.

import { useChatSceneRun } from '@/hooks/useChatSceneRun';
import type { ChatSceneId } from './sceneIds';

export function ChatSceneLayer({ scene, paused }: { scene: ChatSceneId; paused: boolean }) {
    const { layerRef, canvasRef } = useChatSceneRun(scene, paused);
    return (
        <div ref={layerRef} aria-hidden="true" data-chat-scene-layer className="pointer-events-none absolute inset-0 overflow-hidden">
            <canvas ref={canvasRef} className="absolute start-0 top-0" />
        </div>
    );
}

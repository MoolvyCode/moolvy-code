/// <reference types="vite/client" />
import type { ChatEvent, ChatRequest, ModelsResult } from './types';

declare global {
  interface Window {
    api: {
      platform: string;
      win: {
        minimize(): void;
        toggleMaximize(): void;
        close(): void;
        isMaximized(): Promise<boolean>;
        onState(cb: (maximized: boolean) => void): () => void;
      };
      listModels(baseUrl: string): Promise<ModelsResult>;
      getContext(kind: string, baseUrl: string, model: string): Promise<number | null>;
      startChat(id: string, req: ChatRequest): void;
      stopChat(id: string): void;
      onChatEvent(cb: (ev: ChatEvent) => void): () => void;
    };
  }
}
export {};

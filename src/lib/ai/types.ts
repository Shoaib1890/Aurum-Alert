import { MetalType } from '@/types/bullion';

export type AssistantTargetView =
  | 'desk'
  | 'portfolio'
  | 'news'
  | 'vault'
  | 'calculator'
  | 'telegram';

export type AssistantProvider =
  | 'ollama'
  | 'groq'
  | 'nvidia'
  | 'openrouter'
  | 'gemini'
  | 'built_in';

export interface AssistantAction {
  type: 'navigate';
  view: AssistantTargetView;
  metal?: MetalType;
  label: string;
}

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantResponsePayload {
  reply: string;
  provider: AssistantProvider;
  action?: AssistantAction;
  suggestions: string[];
}

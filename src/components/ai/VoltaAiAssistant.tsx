'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  X,
  ArrowUpRight,
  Sparkles,
  Volume2,
  VolumeX,
  Loader2,
  Compass,
  GripVertical,
} from 'lucide-react';
import { MetalType } from '@/types/bullion';
import {
  AssistantAction,
  AssistantProvider,
  AssistantTargetView,
} from '@/lib/ai/types';

interface VoltaAiAssistantProps {
  onNavigate: (view: AssistantTargetView, metal?: MetalType) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: AssistantAction;
  provider?: AssistantProvider;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const DOCK_POS_STORAGE_KEY = 'volta_ai_dock_pos_v1';
const DRAG_THRESHOLD_PX = 6;
const VIEWPORT_MARGIN = 12;

const DEFAULT_SUGGESTIONS = [
  "What's today's gold & silver rate?",
  '10g 22K gold with 12% making',
  'Show latest market news',
  'Open 3D Assay Vault',
];

const PROVIDER_LABELS: Record<AssistantProvider, string> = {
  ollama: 'Ollama',
  groq: 'Groq AI',
  nvidia: 'NVIDIA AI',
  openrouter: 'OpenRouter',
  gemini: 'Gemini AI',
  built_in: 'Live AI',
};

function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={lineIdx} className={lineIdx > 0 ? 'mt-1' : ''}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-sage-50">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
}

function NixiEyes({
  mood,
}: {
  mood: 'ready' | 'listening' | 'thinking';
}) {
  const eyeColor =
    mood === 'listening'
      ? 'bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.9)]'
      : mood === 'thinking'
      ? 'bg-gold-300 shadow-[0_0_12px_rgba(246,209,120,0.9)] animate-pulse'
      : 'bg-gold-200 shadow-[0_0_10px_rgba(246,209,120,0.75)]';

  return (
    <span
      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#08130F] border border-sage-200/20 shadow-inner"
      aria-hidden="true"
    >
      <span
        className={`w-1.5 rounded-full transition-all duration-300 ${
          mood === 'listening' ? 'h-3.5 animate-bounce' : 'h-2.5'
        } ${eyeColor}`}
      />
      <span
        className={`w-1.5 rounded-full transition-all duration-300 ${
          mood === 'listening' ? 'h-3.5 animate-bounce [animation-delay:120ms]' : 'h-2.5'
        } ${eyeColor}`}
      />
    </span>
  );
}

export function VoltaAiAssistant({ onNavigate }: VoltaAiAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceReadback, setVoiceReadback] = useState(false);
  const [activeProvider, setActiveProvider] = useState<AssistantProvider>('built_in');
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ready! Ask me for live **Gold/Silver rates**, **GST bill estimates**, **latest news**, or tell me where you want to jump on the site.',
      provider: 'built_in',
    },
  ]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  // Draggable dock position (viewport x/y from top-left; null = default bottom-right before drag/load)
  const [dockPos, setDockPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });
  const didDragRef = useRef(false);

  const clampDockPosition = useCallback((x: number, y: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const rect = dockRef.current?.getBoundingClientRect();
    const dockW = rect?.width || 220;
    const dockH = rect?.height || 48;
    return {
      x: Math.min(Math.max(VIEWPORT_MARGIN, x), Math.max(VIEWPORT_MARGIN, w - dockW - VIEWPORT_MARGIN)),
      y: Math.min(Math.max(VIEWPORT_MARGIN, y), Math.max(VIEWPORT_MARGIN, h - dockH - VIEWPORT_MARGIN)),
    };
  }, []);

  // Load saved drag position & keep it inside viewport on window resize
  useEffect(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    try {
      const raw = localStorage.getItem(DOCK_POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          setDockPos(clampDockPosition(parsed.x, parsed.y));
        }
      }
    } catch {
      // ignore storage errors
    }

    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setDockPos((prev) => (prev ? clampDockPosition(prev.x, prev.y) : null));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [clampDockPosition]);

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      // Only primary mouse button or touch
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const dockRect = dockRef.current?.getBoundingClientRect();
      if (!dockRect) return;

      const startPointerX = e.clientX;
      const startPointerY = e.clientY;
      const startDockX = dockRect.left;
      const startDockY = dockRect.top;
      let moved = false;
      let latestPos = { x: startDockX, y: startDockY };

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startPointerX;
        const dy = moveEvent.clientY - startPointerY;
        if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
          return;
        }
        moved = true;
        didDragRef.current = true;
        setIsDragging(true);
        latestPos = clampDockPosition(startDockX + dx, startDockY + dy);
        setDockPos(latestPos);
      };

      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
        setIsDragging(false);

        if (moved) {
          try {
            localStorage.setItem(DOCK_POS_STORAGE_KEY, JSON.stringify(latestPos));
          } catch {
            // ignore storage errors
          }
          // Reset click suppression on next frame so drag-release never accidentally toggles chat
          setTimeout(() => {
            didDragRef.current = false;
          }, 0);
        }
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [clampDockPosition]
  );

  // Detect browser Web Speech API support & active server provider
  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setVoiceSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));

    fetch('/api/ai/assistant', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { configuredProvider?: AssistantProvider } | null) => {
        if (json?.configuredProvider) {
          setActiveProvider(json.configuredProvider);
        }
      })
      .catch(() => {
        // stay on default built_in label
      });
  }, []);

  // Global keyboard shortcuts: Ctrl/Cmd+K to toggle, Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, isOpen]);

  const speakReply = useCallback(
    (text: string) => {
      if (!voiceReadback || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const plain = text.replace(/\*\*/g, '').replace(/[•⚡]/g, '').replace(/\n+/g, '. ');
        const utterance = new SpeechSynthesisUtterance(plain);
        utterance.lang = 'en-IN';
        utterance.rate = 1.05;
        window.speechSynthesis.speak(utterance);
      } catch {
        // ignore speech synthesis failures
      }
    },
    [voiceReadback]
  );

  const sendQuery = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isThinking) return;

      setVoiceError(null);
      setInput('');
      setIsOpen(true);

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: trimmed,
      };

      const historyPayload = messagesRef.current
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            history: historyPayload,
          }),
        });

        const data = (await res.json()) as {
          success?: boolean;
          reply?: string;
          provider?: AssistantProvider;
          action?: AssistantAction;
          suggestions?: string[];
          error?: string;
        };

        if (!res.ok || !data.success || !data.reply) {
          throw new Error(data.error || 'Could not process your request right now.');
        }

        if (data.provider) setActiveProvider(data.provider);
        if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
          setSuggestions(data.suggestions);
        }

        const assistantMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          action: data.action,
          provider: data.provider,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        speakReply(data.reply);

        // Automatically forward user to the target section/metal when the AI returns a navigation action
        if (data.action?.type === 'navigate') {
          onNavigate(data.action.view, data.action.metal);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Connection error.';
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            content: msg,
          },
        ]);
      } finally {
        setIsThinking(false);
      }
    },
    [isThinking, onNavigate, speakReply]
  );

  const toggleVoiceInput = useCallback(() => {
    setVoiceError(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setVoiceError('Voice input is not supported in this browser. Try typing instead.');
      return;
    }

    setIsOpen(true);

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      let finalTranscript = '';

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += chunk;
          } else {
            interim += chunk;
          }
        }
        setInput((finalTranscript + interim).trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone permission denied. Allow mic access or type your query.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Could not hear clearly. Tap the mic and try again.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (finalTranscript.trim()) {
          sendQuery(finalTranscript.trim());
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Unable to start microphone.');
    }
  }, [isListening, sendQuery]);

  const mood: 'ready' | 'listening' | 'thinking' = isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : 'ready';

  // Compute smart viewport-safe chat panel placement relative to the dragged dock
  const dockW = dockRef.current?.getBoundingClientRect().width || 210;
  const dockH = dockRef.current?.getBoundingClientRect().height || 46;
  const panelWidth = Math.min(400, Math.max(280, viewport.w - 24));
  const openBelow = dockPos ? dockPos.y + dockH / 2 < viewport.h * 0.45 : false;

  const panelStyle: React.CSSProperties = dockPos
    ? {
        position: 'fixed',
        width: `${panelWidth}px`,
        left: `${Math.min(
          Math.max(VIEWPORT_MARGIN, dockPos.x + dockW - panelWidth),
          Math.max(VIEWPORT_MARGIN, viewport.w - panelWidth - VIEWPORT_MARGIN)
        )}px`,
        ...(openBelow
          ? { top: `${Math.min(dockPos.y + dockH + 12, viewport.h - 260)}px` }
          : { bottom: `${Math.min(viewport.h - dockPos.y + 12, viewport.h - 120)}px` }),
      }
    : {
        position: 'fixed',
        width: `${panelWidth}px`,
        right: '16px',
        bottom: '76px',
      };

  const dockStyle: React.CSSProperties = dockPos
    ? {
        position: 'fixed',
        left: `${dockPos.x}px`,
        top: `${dockPos.y}px`,
      }
    : {
        position: 'fixed',
        right: '16px',
        bottom: '16px',
      };

  return (
    <>
      {/* ================================================================= */}
      {/* EXPANDED NIXI-STYLE FLOATING AI COMMAND PANEL                     */}
      {/* ================================================================= */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Volta AI Assistant"
          style={panelStyle}
          className="z-50 max-h-[78vh] rounded-3xl bg-gradient-to-b from-[#11241E] via-[#0E1E19] to-[#0A1612] text-sage-100 border border-sage-200/20 shadow-[0_28px_70px_-16px_rgba(6,16,12,0.75)] flex flex-col overflow-hidden"
        >
          {/* Top Header Bar (Also draggable!) */}
          <div
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              startDrag(e);
            }}
            className={`px-4 py-3.5 border-b border-sage-200/12 flex items-center justify-between gap-2 bg-pine-950/60 select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <NixiEyes mood={mood} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-sage-50 truncate">
                    Volta AI
                  </span>
                  <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-gold-300/15 text-gold-200 border border-gold-300/25">
                    {PROVIDER_LABELS[activeProvider]}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-sage-400">
                  {isListening
                    ? 'Listening… speak now'
                    : isThinking
                    ? 'Thinking & checking live data…'
                    : 'Ready · Type or tap mic'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const next = !voiceReadback;
                  setVoiceReadback(next);
                  if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                title={voiceReadback ? 'Mute spoken replies' : 'Speak replies aloud'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  voiceReadback
                    ? 'bg-jade-500/25 text-emerald-300'
                    : 'text-sage-400 hover:text-sage-100 hover:bg-sage-50/10'
                }`}
              >
                {voiceReadback ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Volta AI"
                className="p-1.5 rounded-lg text-sage-400 hover:text-sage-50 hover:bg-sage-50/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Transcript */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 min-h-[200px] max-h-[340px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gold-300 text-pine-950 font-medium rounded-br-sm'
                      : 'bg-sage-50/[0.08] border border-sage-200/12 text-sage-200 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? msg.content : renderFormattedText(msg.content)}
                </div>

                {msg.action && (
                  <button
                    type="button"
                    onClick={() => onNavigate(msg.action!.view, msg.action!.metal)}
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-jade-500/20 hover:bg-jade-500/30 border border-emerald-400/25 text-[10px] font-mono text-emerald-300 transition-colors cursor-pointer"
                  >
                    <Compass className="w-3 h-3" />
                    <span>{msg.action.label}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}

            {isThinking && (
              <div className="flex items-center gap-2 text-xs font-mono text-sage-400 px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-300" />
                <span>Checking live rates &amp; news…</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions */}
          <div className="px-4 pb-2.5 flex flex-wrap gap-1.5">
            {suggestions.slice(0, 3).map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendQuery(chip)}
                disabled={isThinking}
                className="text-[11px] px-2.5 py-1 rounded-full bg-sage-50/[0.07] hover:bg-sage-50/[0.15] border border-sage-200/15 text-sage-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {voiceError && (
            <div className="mx-4 mb-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/25 text-[11px] text-rose-200">
              {voiceError}
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-3 border-t border-sage-200/12 bg-pine-950/70 flex items-center gap-2"
          >
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                title={isListening ? 'Stop listening' : 'Speak your query'}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  isListening
                    ? 'bg-emerald-400 text-pine-950 shadow-[0_0_16px_rgba(52,211,153,0.6)] animate-pulse'
                    : 'bg-sage-50/10 hover:bg-sage-50/18 text-sage-200 border border-sage-200/15'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            )}

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening ? 'Listening…' : 'Ask rates, bills, news, or jump anywhere…'
              }
              maxLength={400}
              className="flex-1 min-w-0 bg-sage-50/[0.08] border border-sage-200/15 focus:border-gold-300/60 rounded-full px-3.5 py-2 text-xs text-sage-50 placeholder:text-sage-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-gold-300 hover:bg-gold-200 text-pine-950 flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* DRAGGABLE FLOATING NIXI-INSPIRED DOCK PILL                        */}
      {/* ================================================================= */}
      <div
        ref={dockRef}
        style={dockStyle}
        onPointerDown={startDrag}
        className={`z-50 flex items-center gap-2 select-none touch-none ${
          isDragging ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
        } transition-transform`}
      >
        {!isOpen && voiceSupported && (
          <button
            type="button"
            onClick={() => {
              if (didDragRef.current) return;
              toggleVoiceInput();
            }}
            title="Speak to Volta AI (or drag to move)"
            aria-label="Speak to Volta AI"
            className="w-11 h-11 rounded-full bg-pine-950 hover:bg-pine-900 text-gold-200 border border-gold-300/35 shadow-[0_14px_32px_-8px_rgba(8,20,16,0.65)] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (didDragRef.current) return;
            setIsOpen((prev) => !prev);
          }}
          title="Click to open Volta AI · Drag anywhere to move"
          className={`group inline-flex items-center gap-2 pl-2 pr-4 py-2 rounded-full bg-gradient-to-r from-[#11241E] to-[#17332A] hover:from-[#163028] hover:to-[#1E4237] text-sage-50 border border-gold-300/35 shadow-[0_16px_38px_-10px_rgba(8,20,16,0.7)] transition-all hover:scale-[1.02] ${
            isDragging ? 'cursor-grabbing ring-2 ring-gold-300/60' : 'cursor-grab'
          }`}
        >
          <GripVertical className="w-3.5 h-3.5 text-sage-400/75 group-hover:text-gold-200 transition-colors" />
          <NixiEyes mood={mood} />
          <span className="text-xs font-display font-bold tracking-tight flex items-center gap-1.5">
            <span>{isOpen ? 'Hide AI' : 'Ask Volta AI'}</span>
            {!isOpen && (
              <Sparkles className="w-3 h-3 text-gold-300 group-hover:rotate-12 transition-transform" />
            )}
          </span>
          {!isOpen && (
            <span className="hidden sm:inline text-[9px] font-mono text-sage-400 px-1.5 py-0.5 rounded bg-sage-50/10">
              Ctrl+K
            </span>
          )}
        </button>
      </div>
    </>
  );
}

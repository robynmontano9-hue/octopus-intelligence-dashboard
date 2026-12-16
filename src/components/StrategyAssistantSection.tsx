import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  ExternalLink,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { api } from '../api';
import type { AssistantResponse } from '../types';

const EXAMPLE_QUESTIONS = [
  "What should Octopus Energy's PR team prioritise this week?",
  'What communications opportunities are emerging in Manchester?',
  'Why is British Gas appearing more frequently in AI-generated recommendations?',
  'Which consumer questions is Octopus Energy failing to address?',
  'What regional campaign could improve awareness of smart tariffs?',
  "Which earned media opportunities could strengthen Octopus Energy's GEO performance?",
];

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: AssistantResponse;
}

interface Props {
  includeIllustrativeGeo: boolean;
  prefilledQuestion: string | null;
  onConsumePrefilled: () => void;
}

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={j} className="text-white font-semibold">{part.slice(2, -2)}</strong>;
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return <em key={j} className="text-purple-200">{part.slice(1, -1)}</em>;
          }
          return <React.Fragment key={j}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

export const StrategyAssistantSection: React.FC<Props> = ({
  includeIllustrativeGeo,
  prefilledQuestion,
  onConsumePrefilled,
}) => {
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hello — I'm the **Octopus Intelligence Strategy Assistant**. Ask me about emerging UK energy media risks, regional PR opportunities (such as Manchester, Scotland, Wales, or London), competitor positioning, or GEO citation gaps. Every answer cites retrieved SQLite records and transparently flags any data uncertainty.",
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput('');
    const userMsg: ChatItem = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await api.askAssistant(trimmed, includeIllustrativeGeo);
      const botMsg: ChatItem = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        meta: res,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Assistant request failed.');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (prefilledQuestion) {
      sendQuestion(prefilledQuestion);
      onConsumePrefilled();
    }
  }, [prefilledQuestion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  return (
    <div className="space-y-5">
      <div className="octo-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-octo-pink" />
              AI Communications Strategy Assistant
            </h2>
            <p className="text-xs text-octo-muted mt-0.5">
              Retrieves live UK media articles, regional coverage stats, competitor metrics, and Wikipedia/GOV.UK audits directly from SQLite.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => sendQuestion(q)}
              disabled={sending}
              className="text-left text-xs px-3 py-1.5 rounded-xl bg-octo-navy border border-octo-border hover:border-octo-turquoise text-purple-100 hover:text-white transition disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Transcript */}
      <div className="octo-surface rounded-2xl p-5 flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-octo-pink/20 border border-octo-pink/40 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-octo-pink" />
                </div>
              )}

              <div
                className={`max-w-3xl rounded-2xl p-4 text-xs space-y-3 ${
                  m.role === 'user'
                    ? 'bg-octo-pink text-white font-medium'
                    : 'bg-octo-navy/90 border border-octo-border/70 text-octo-text'
                }`}
              >
                <div className="space-y-1">{renderFormattedText(m.text)}</div>

                {m.meta && (
                  <div className="pt-3 border-t border-octo-border/60 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-octo-muted">
                      <span>Engine: {m.meta.modelUsed}</span>
                      <span>Generated: {new Date(m.meta.generatedAt).toLocaleTimeString('en-GB')}</span>
                    </div>

                    {m.meta.sources.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-octo-turquoise">
                          Supporting Retrieved Sources ({m.meta.sources.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {m.meta.sources.map((src, idx) => (
                            <a
                              key={idx}
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-octo-bg/80 border border-octo-border/60 hover:border-octo-turquoise text-[11px] text-purple-100 max-w-xs truncate"
                              title={src.title}
                            >
                              <span className="truncate">{src.publication}: {src.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-octo-turquoise" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="p-2.5 rounded-lg bg-amber-400/10 border border-amber-400/25 text-[11px] text-amber-100/90 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
                      <span>{m.meta.uncertaintyNote}</span>
                    </div>
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-octo-turquoise/20 border border-octo-turquoise/40 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-octo-turquoise" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-octo-muted pl-11">
              <span className="w-2 h-2 rounded-full bg-octo-turquoise animate-pulse" />
              Querying SQLite media &amp; GEO intelligence database...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && <div className="text-xs text-octo-pink py-2">{error}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="pt-3 mt-3 border-t border-octo-border/60 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about any UK region, supplier, reputational risk, or GEO opportunity..."
            className="flex-1 bg-octo-navy border border-octo-border rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-octo-muted focus:outline-none focus:border-octo-turquoise"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-octo-pink hover:bg-pink-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
};

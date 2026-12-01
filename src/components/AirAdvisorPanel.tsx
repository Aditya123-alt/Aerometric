import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { CityAqiRecord } from '../types/aqi';
import { classifyUsAqi, getEnvironmentMood } from '../utils/aqi';
import { HealthPrecautionsModule } from './HealthPrecautionsModule';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  lookedUpCities?: string[];
}

interface AirAdvisorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRecord: CityAqiRecord | null;
  globalSnapshot?: {
    trackedCount: number;
    cleanestCity: string;
    cleanestAqi: number;
    highestCity: string;
    highestAqi: number;
  };
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-xs leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1 w-1 rounded-full bg-teal-700 shrink-0" aria-hidden="true" />
              <span>{line.slice(2).replace(/\*\*/g, '')}</span>
            </div>
          );
        }

        return <p key={idx}>{line.replace(/\*\*/g, '')}</p>;
      })}
    </div>
  );
}

export function AirAdvisorPanel({
  isOpen,
  onClose,
  selectedRecord,
  globalSnapshot,
}: AirAdvisorPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const activeCityName = selectedRecord?.city.name ?? 'your city';
  const mood = selectedRecord ? getEnvironmentMood(selectedRecord.current.usAqi) : 'greenery';

  const quickPrompts =
    mood === 'greenery'
      ? [
          `Is it great for outdoor running in ${activeCityName} today?`,
          `Which indoor plants help keep home air fresh?`,
          `Compare ${activeCityName} with Tokyo right now.`,
        ]
      : mood === 'semi-danger'
        ? [
            `Why is ${activeCityName} in the 50–100 semi-danger zone?`,
            `Should I keep windows closed in ${activeCityName}?`,
            `Check live air quality in Reykjavik and Singapore.`,
          ]
        : [
            `What precautions should I take in ${activeCityName} above 100 AQI?`,
            `Which pollutant is driving the alert in ${activeCityName}?`,
            `Find a clean-air city in Europe or Oceania right now.`,
          ];

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);
    setErrorMsg(null);

    try {
      const selectedContext = selectedRecord
        ? {
            cityName: selectedRecord.city.name,
            country: selectedRecord.city.country,
            usAqi: Math.round(selectedRecord.current.usAqi),
            euAqi: Math.round(selectedRecord.current.euAqi),
            pm25: Number(selectedRecord.current.pm25.toFixed(1)),
            pm10: Number(selectedRecord.current.pm10.toFixed(1)),
            o3: Number(selectedRecord.current.o3.toFixed(1)),
            no2: Number(selectedRecord.current.no2.toFixed(1)),
            so2: Number(selectedRecord.current.so2.toFixed(1)),
            co: Number(selectedRecord.current.co.toFixed(1)),
            uvIndex: Number(selectedRecord.current.uvIndex.toFixed(1)),
            dust: Number(selectedRecord.current.dust.toFixed(1)),
            tierLabel: classifyUsAqi(selectedRecord.current.usAqi).label,
          }
        : undefined;

      const res = await fetch('/api/ask-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          selectedContext,
          globalSnapshot,
        }),
      });

      const payload = (await res.json()) as {
        answer?: string;
        lookedUpCities?: string[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || 'Unable to reach the Air Advisor.');
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: payload.answer || 'No response received.',
        lookedUpCities: payload.lookedUpCities,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Unable to get a response right now.');
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label="Aerometric Air Advisor"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/18 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="glass-panel flex h-full w-full max-w-md flex-col border-l border-white/80 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-900/8 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Air Quality Advisor
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {selectedRecord
                ? `Grounded in ${selectedRecord.city.name} · US AQI ${Math.round(selectedRecord.current.usAqi)}`
                : 'Ask about any city, pollutant, or health advice'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setErrorMsg(null);
                }}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-900/6 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Air Quality Advisor"
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-900/6 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Dynamic Health Precautions Module */}
        {selectedRecord && (
          <HealthPrecautionsModule
            cityName={selectedRecord.city.name}
            metrics={selectedRecord.current}
            onAskAboutPrecaution={(prompt) => sendQuestion(prompt)}
          />
        )}

        {/* Message stream */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="glass-panel-soft rounded-2xl p-4 text-xs leading-relaxed text-slate-700">
                Ask me anything about air quality, outdoor exercise safety, indoor ventilation,
                pollutant readings, or live conditions in any city around the world.
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-2">
                  Suggested questions
                </div>
                <div className="space-y-2">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuestion(prompt)}
                      className="glass-panel-soft flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs text-slate-800 hover:bg-white/80 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-teal-800 text-white'
                    : 'glass-panel-soft text-slate-800'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="text-xs leading-relaxed">{msg.text}</p>
                ) : (
                  renderFormattedText(msg.text)
                )}

                {msg.lookedUpCities && msg.lookedUpCities.length > 0 && (
                  <div className="mt-2 border-t border-slate-900/8 pt-1.5 text-[11px] text-slate-500">
                    Checked live telemetry · {msg.lookedUpCities.join(' · ')}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-start">
              <div className="glass-panel-soft rounded-2xl px-4 py-3 text-xs text-slate-500">
                Checking atmospheric readings…
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-rose-700/20 bg-rose-50/80 px-4 py-3 text-xs text-rose-900">
              {errorMsg}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="border-t border-slate-900/8 p-4"
        >
          <div className="glass-panel-soft flex items-center gap-2 rounded-2xl px-3.5 py-2 focus-within:ring-2 focus-within:ring-teal-700/25">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about any city or air metric…"
              aria-label="Ask Air Quality Advisor"
              className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send question"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-800 text-white transition-colors hover:bg-teal-900 disabled:opacity-45 shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

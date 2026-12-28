import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  X,
  Send,
  AlertTriangle,
  ArrowRight,
  Building2,
  UserRound,
  Languages,
} from 'lucide-react';
import { askCareNavigator, AssistantResponse } from '../../services/assistantClient';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface ChatTurn {
  id: string;
  role: 'user' | 'guide';
  text: string;
  meta?: AssistantResponse;
}

const QUICK_PROMPTS: Record<'en' | 'hi', string[]> = {
  en: [
    'Which specialist should I consult for fever and cough?',
    'Find a nearby cardiologist',
    'Find hospitals for orthopedic treatment',
    'How can I book an appointment?',
    'How does online consultation work?',
  ],
  hi: [
    'बुखार और खांसी के लिए किस डॉक्टर से मिलें?',
    'नजदीकी हृदय रोग विशेषज्ञ खोजें',
    'हड्डी के इलाज के लिए अस्पताल खोजें',
    'अपॉइंटमेंट कैसे बुक करें?',
    'ऑनलाइन परामर्श कैसे काम करता है?',
  ],
};

export const CareNavigator: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const submitQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError('');
    setInput('');
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setTurns((prev) => [...prev, userTurn]);
    setLoading(true);

    try {
      const response = await askCareNavigator({
        message: trimmed,
        language,
      });
      const guideTurn: ChatTurn = {
        id: `g-${Date.now()}`,
        role: 'guide',
        text: response.reply,
        meta: response,
      };
      setTurns((prev) => [...prev, guideTurn]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Care Guide right now. You can browse Specialties or Hospitals directly.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    submitQuestion(input);
  };

  return (
    <div className="care-guide-root">
      {!isOpen ? (
        <button
          type="button"
          className="care-guide-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open Care Guide healthcare navigation assistant"
        >
          <Compass size={18} />
          <span>{language === 'hi' ? 'केयर गाइड' : 'Care Guide'}</span>
        </button>
      ) : (
        <aside
          className="care-guide-panel"
          role="dialog"
          aria-label="JEEVAN PATH Care Guide"
        >
          {/* Header */}
          <div className="care-guide-header">
            <div>
              <div className="row-wrap" style={{ gap: '0.45rem' }}>
                <Compass size={17} color="#244B68" />
                <strong style={{ fontSize: '0.96rem', color: 'var(--color-ink-primary)' }}>
                  {language === 'hi' ? 'JEEVAN PATH केयर गाइड' : 'JEEVAN PATH Care Guide'}
                </strong>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)', marginTop: '2px' }}>
                {language === 'hi'
                  ? 'सही विशेषज्ञता और सत्यापित अस्पताल खोजें'
                  : 'Specialty guidance & verified care navigation'}
              </p>
            </div>

            <div className="row-wrap" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
                aria-label="Switch language between English and Hindi"
              >
                <Languages size={13} />
                {language === 'en' ? 'हिन्दी' : 'English'}
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setIsOpen(false)}
                aria-label="Close Care Guide"
                style={{ padding: '0.4rem' }}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="care-guide-body">
            {turns.length === 0 && (
              <div className="stack-sm">
                <p style={{ fontSize: '0.86rem', lineHeight: 1.55 }}>
                  {language === 'hi'
                    ? 'आप किस विशेषज्ञ से मिलना चाहते हैं, अस्पताल खोजना चाहते हैं, या अपॉइंटमेंट व ऑनलाइन परामर्श के बारे में जानना चाहते हैं?'
                    : 'Ask which medical specialty fits your concern, search verified hospitals and doctors, or learn how appointments and online consultations work.'}
                </p>

                <div className="stack-sm" style={{ gap: '0.4rem' }}>
                  {QUICK_PROMPTS[language].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="care-guide-prompt-btn"
                      onClick={() => submitQuestion(prompt)}
                    >
                      <span>{prompt}</span>
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((turn) => (
              <div
                key={turn.id}
                className={
                  turn.role === 'user'
                    ? 'care-guide-msg care-guide-msg--user'
                    : 'care-guide-msg care-guide-msg--guide'
                }
              >
                {turn.meta?.urgentAlert && (
                  <div
                    className="demo-banner"
                    role="alert"
                    style={{ padding: '0.65rem 0.8rem', marginBottom: '0.5rem', fontSize: '0.8rem' }}
                  >
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>
                        {turn.meta.language === 'hi'
                          ? 'आपातकालीन चिकित्सा सलाह:'
                          : 'Urgent Medical Assessment Advised:'}
                      </strong>{' '}
                      {turn.meta.language === 'hi'
                        ? 'कृपया तुरंत 112 / 108 पर कॉल करें या नजदीकी आपातकालीन अस्पताल जाएँ।'
                        : 'Call 112 / 108 or visit the nearest hospital emergency department immediately.'}
                    </span>
                  </div>
                )}

                <p
                  style={{
                    fontSize: '0.86rem',
                    lineHeight: 1.55,
                    color: turn.role === 'user' ? '#FAFAF7' : 'var(--color-ink-primary)',
                  }}
                >
                  {turn.text}
                </p>

                {turn.meta && (
                  <div className="stack-sm" style={{ marginTop: '0.6rem', gap: '0.45rem' }}>
                    {turn.meta.recommendedSpecialty && (
                      <div className="row-wrap" style={{ gap: '0.35rem' }}>
                        <Badge variant="sage">
                          {turn.meta.language === 'hi'
                            ? turn.meta.recommendedSpecialty.hi
                            : turn.meta.recommendedSpecialty.name}
                        </Badge>
                        <Badge variant="neutral">
                          {turn.meta.mode === 'gemini-api'
                            ? 'Gemini + Verified DB'
                            : 'Verified Care Guide'}
                        </Badge>
                      </div>
                    )}

                    {turn.meta.verifiedHospitals.length > 0 && (
                      <div className="stack-sm" style={{ gap: '0.3rem' }}>
                        {turn.meta.verifiedHospitals.map((h) => (
                          <Link
                            key={h.id}
                            to={`/hospitals/${encodeURIComponent(h.id)}`}
                            className="care-guide-provider-link"
                            onClick={() => setIsOpen(false)}
                          >
                            <Building2 size={14} />
                            <span>
                              {h.name} ({h.city})
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {turn.meta.verifiedDoctors.length > 0 && (
                      <div className="stack-sm" style={{ gap: '0.3rem' }}>
                        {turn.meta.verifiedDoctors.map((d) => (
                          <Link
                            key={d.id}
                            to={`/doctors/${encodeURIComponent(d.id)}`}
                            className="care-guide-provider-link"
                            onClick={() => setIsOpen(false)}
                          >
                            <UserRound size={14} />
                            <span>
                              {d.name}
                              {d.hospitalName ? ` · ${d.hospitalName}` : ''}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {turn.meta.suggestedLinks.length > 0 && (
                      <div className="row-wrap" style={{ gap: '0.4rem' }}>
                        {turn.meta.suggestedLinks.map((lnk) => (
                          <Link
                            key={lnk.to}
                            to={lnk.to}
                            className="btn btn--secondary btn--sm"
                            onClick={() => setIsOpen(false)}
                          >
                            {lnk.label}
                            <ArrowRight size={12} />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="care-guide-msg care-guide-msg--guide" role="status">
                <span style={{ fontSize: '0.84rem', color: 'var(--color-ink-muted)' }}>
                  {language === 'hi'
                    ? 'सत्यापित जानकारी खोजी जा रही है...'
                    : 'Checking verified specialties and care options...'}
                </span>
              </div>
            )}

            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
          </div>

          {/* Input & Disclaimer */}
          <form onSubmit={handleFormSubmit} className="care-guide-footer" noValidate>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                className="field__input"
                placeholder={
                  language === 'hi'
                    ? 'अपना प्रश्न लिखें (जैसे: बुखार, हड्डी, अपॉइंटमेंट)...'
                    : 'Ask about specialties, hospitals, or booking...'
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                aria-label="Ask Care Guide"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={loading || !input.trim()}
                aria-label="Send question"
              >
                <Send size={15} />
              </Button>
            </div>
            <p style={{ fontSize: '0.7rem', color: 'var(--color-ink-muted)', marginTop: '0.45rem' }}>
              {language === 'hi'
                ? 'यह केवल स्वास्थ्य नेविगेशन मार्गदर्शन है — चिकित्सा निदान या दवा का नुस्खा नहीं।'
                : 'Navigation guidance only — does not diagnose, prescribe, or replace a doctor.'}
            </p>
          </form>
        </aside>
      )}
    </div>
  );
};

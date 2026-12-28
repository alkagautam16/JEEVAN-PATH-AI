export interface AssistantSuggestedLink {
  label: string;
  to: string;
}

export interface AssistantResponse {
  reply: string;
  language: 'en' | 'hi';
  mode: 'gemini-api' | 'verified-fallback';
  urgentAlert: boolean;
  recommendedSpecialty: {
    id: string;
    name: string;
    hi: string;
  } | null;
  verifiedHospitals: {
    id: string;
    name: string;
    city: string;
    hospitalType: string;
  }[];
  verifiedDoctors: {
    id: string;
    name: string;
    specialization: string;
    qualification: string | null;
    hospitalName: string | null;
  }[];
  suggestedLinks: AssistantSuggestedLink[];
  disclaimer: string;
}

export async function askCareNavigator(payload: {
  message: string;
  language: 'en' | 'hi';
  city?: string;
}): Promise<AssistantResponse> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<AssistantResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Care Guide request failed (${res.status})`);
  }

  // Strictly validate response structure
  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Received an invalid response from the healthcare navigation service.');
  }

  return {
    reply: data.reply,
    language: data.language === 'hi' ? 'hi' : 'en',
    mode: data.mode === 'gemini-api' ? 'gemini-api' : 'verified-fallback',
    urgentAlert: Boolean(data.urgentAlert),
    recommendedSpecialty: data.recommendedSpecialty || null,
    verifiedHospitals: Array.isArray(data.verifiedHospitals) ? data.verifiedHospitals : [],
    verifiedDoctors: Array.isArray(data.verifiedDoctors) ? data.verifiedDoctors : [],
    suggestedLinks: Array.isArray(data.suggestedLinks) ? data.suggestedLinks : [],
    disclaimer:
      typeof data.disclaimer === 'string'
        ? data.disclaimer
        : 'Healthcare navigation guidance only — not a medical diagnosis or prescription.',
  };
}

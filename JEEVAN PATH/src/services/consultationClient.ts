export interface ConsultationRoomSession {
  room: {
    id: string;
    appointmentId: string;
    status: string;
    recordingEnabled: boolean;
    patientConsentAt: string;
    hospitalName: string;
    doctorName: string;
    preferredDate: string;
    slotTime: string;
    consultationMode: string;
  };
  iceServers: RTCIceServer[];
  signalingMode: string;
}

export interface SignalingMessage {
  id: string;
  senderRole: string;
  signalType: 'offer' | 'answer' | 'ice-candidate' | 'hangup';
  payload: Record<string, unknown>;
  createdAt: string;
}

async function parseOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || fallbackMsg);
  }
  return data as T;
}

export async function startConsultationRoom(
  appointmentId: string,
  consentAccepted: boolean
): Promise<ConsultationRoomSession> {
  const res = await fetch('/api/consultations/rooms/start', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appointmentId, consentAccepted }),
  });
  return parseOrThrow(res, 'Unable to start consultation room.');
}

export async function postConsultationSignal(
  roomId: string,
  signalType: 'offer' | 'answer' | 'ice-candidate' | 'hangup',
  payload: unknown
): Promise<void> {
  const res = await fetch(
    `/api/consultations/rooms/${encodeURIComponent(roomId)}/signal`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signalType, payload }),
    }
  );
  await parseOrThrow(res, 'Signaling message failed.');
}

export async function pollConsultationSignals(
  roomId: string
): Promise<{ roomStatus: string; signals: SignalingMessage[] }> {
  const res = await fetch(
    `/api/consultations/rooms/${encodeURIComponent(roomId)}/signals`,
    { credentials: 'same-origin' }
  );
  return parseOrThrow(res, 'Unable to poll signaling messages.');
}

export async function endConsultationRoom(roomId: string): Promise<void> {
  const res = await fetch(
    `/api/consultations/rooms/${encodeURIComponent(roomId)}/end`,
    {
      method: 'POST',
      credentials: 'same-origin',
    }
  );
  await parseOrThrow(res, 'Unable to end consultation room.');
}

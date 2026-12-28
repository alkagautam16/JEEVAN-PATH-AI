import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  Lock,
  AlertCircle,
  Building2,
  ArrowLeft,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ConsultationRoomSession,
  endConsultationRoom,
  pollConsultationSignals,
  postConsultationSignal,
  startConsultationRoom,
} from '../services/consultationClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

type ConnectionState =
  | 'CONSENT_REQUIRED'
  | 'INITIALIZING'
  | 'WAITING_FOR_DOCTOR'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'MEDIA_UNAVAILABLE'
  | 'ERROR'
  | 'ENDED';

export const ConsultationRoomPage: React.FC = () => {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const { user, loading: authLoading } = useAuth();

  const [consentChecked, setConsentChecked] = useState(false);
  const [session, setSession] = useState<ConsultationRoomSession | null>(null);
  const [connState, setConnState] = useState<ConnectionState>('CONSENT_REQUIRED');
  const [errorMessage, setErrorMessage] = useState('');
  const [mediaNotice, setMediaNotice] = useState('');

  const [audioMuted, setAudioMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const processedSignalIdsRef = useRef<Set<string>>(new Set());

  const cleanupMediaAndPeer = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setHasRemoteVideo(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMediaAndPeer();
    };
  }, [cleanupMediaAndPeer]);

  const initializeWebRtc = useCallback(
    async (activeSession: ConsultationRoomSession) => {
      cleanupMediaAndPeer();
      setErrorMessage('');
      setMediaNotice('');
      processedSignalIdsRef.current.clear();

      // 1. Request camera & microphone permissions
      let stream: MediaStream | null = null;
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true,
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
            setVideoOff(true);
            setMediaNotice(
              'Camera unavailable or permission declined — connected with microphone audio only.'
            );
          } catch {
            setConnState('MEDIA_UNAVAILABLE');
            setMediaNotice(
              'Camera and microphone permissions were denied or no media hardware was detected. Authenticated WebRTC signaling is ready, but media devices are required to speak with your doctor.'
            );
          }
        }
      } else {
        setConnState('MEDIA_UNAVAILABLE');
        setMediaNotice(
          'Your browser environment does not expose camera/microphone capture (getUserMedia).'
        );
      }

      if (stream) {
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setAudioMuted(false);
        setVideoOff(stream.getVideoTracks().length === 0);
      }

      // 2. Establish real RTCPeerConnection with authenticated backend signaling
      if (typeof RTCPeerConnection === 'undefined') {
        setConnState('ERROR');
        setErrorMessage('WebRTC RTCPeerConnection is not supported in this browser.');
        return;
      }

      const pc = new RTCPeerConnection({ iceServers: activeSession.iceServers });
      peerRef.current = pc;

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream!));
      }

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (remoteVideoRef.current && remoteStream) {
          remoteVideoRef.current.srcObject = remoteStream;
          setHasRemoteVideo(true);
          setConnState('CONNECTED');
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          postConsultationSignal(
            activeSession.room.id,
            'ice-candidate',
            event.candidate.toJSON()
          ).catch(() => {
            // Signaling error handled via connection state
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setConnState('CONNECTED');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setConnState('RECONNECTING');
        }
      };

      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await postConsultationSignal(activeSession.room.id, 'offer', {
          type: offer.type,
          sdp: offer.sdp,
        });
        if (stream) {
          setConnState('WAITING_FOR_DOCTOR');
        }
      } catch (err) {
        setConnState('ERROR');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to initialize WebRTC offer over authenticated signaling.'
        );
        return;
      }

      // 3. Poll authenticated backend signaling for remote doctor answer & ICE candidates
      pollTimerRef.current = window.setInterval(async () => {
        try {
          const { roomStatus, signals } = await pollConsultationSignals(
            activeSession.room.id
          );
          if (roomStatus === 'ENDED') {
            cleanupMediaAndPeer();
            setConnState('ENDED');
            return;
          }

          for (const sig of signals) {
            if (processedSignalIdsRef.current.has(sig.id)) continue;
            processedSignalIdsRef.current.add(sig.id);

            if (sig.signalType === 'answer' && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(
                new RTCSessionDescription(sig.payload as unknown as RTCSessionDescriptionInit)
              );
            } else if (sig.signalType === 'ice-candidate') {
              await pc.addIceCandidate(
                new RTCIceCandidate(sig.payload as unknown as RTCIceCandidateInit)
              );
            } else if (sig.signalType === 'hangup') {
              cleanupMediaAndPeer();
              setConnState('ENDED');
            }
          }
        } catch {
          // Transient polling error ignored until reconnect
        }
      }, 2500);
    },
    [cleanupMediaAndPeer]
  );

  const handleStartConsultation = async () => {
    if (!appointmentId) return;
    if (!consentChecked) {
      setErrorMessage('Please confirm privacy and non-recording consent before joining.');
      return;
    }
    setErrorMessage('');
    setConnState('INITIALIZING');
    try {
      const started = await startConsultationRoom(appointmentId, true);
      setSession(started);
      await initializeWebRtc(started);
    } catch (err) {
      setConnState('ERROR');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to start private consultation room.'
      );
    }
  };

  const handleToggleAudio = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !audioMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setAudioMuted(nextMuted);
  };

  const handleToggleVideo = () => {
    if (!localStreamRef.current) return;
    const nextOff = !videoOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setVideoOff(nextOff);
  };

  const handleReconnect = async () => {
    if (!session) return;
    setConnState('RECONNECTING');
    await initializeWebRtc(session);
  };

  const handleEndCall = async () => {
    cleanupMediaAndPeer();
    if (session) {
      try {
        await postConsultationSignal(session.room.id, 'hangup', { reason: 'patient-ended' });
        await endConsultationRoom(session.room.id);
      } catch {
        // Already cleaned up locally
      }
    }
    setConnState('ENDED');
  };

  if (authLoading) {
    return (
      <section className="section">
        <div className="container">
          <p>Verifying authenticated consultation access...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={`/auth?redirect=${encodeURIComponent(`/consultation-room/${appointmentId || ''}`)}`}
        replace
      />
    );
  }

  const statusBadgeMap: Record<
    ConnectionState,
    { label: string; variant: 'blue' | 'sage' | 'coral' | 'neutral' }
  > = {
    CONSENT_REQUIRED: { label: 'Consent Required', variant: 'neutral' },
    INITIALIZING: { label: 'Connecting...', variant: 'blue' },
    WAITING_FOR_DOCTOR: { label: 'Waiting for Doctor', variant: 'blue' },
    CONNECTED: { label: 'Connected (WebRTC)', variant: 'sage' },
    RECONNECTING: { label: 'Reconnecting...', variant: 'coral' },
    MEDIA_UNAVAILABLE: { label: 'Camera / Mic Unavailable', variant: 'coral' },
    ERROR: { label: 'Connection Error', variant: 'coral' },
    ENDED: { label: 'Call Ended', variant: 'neutral' },
  };

  const statusMeta = statusBadgeMap[connState];

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div>
            <Link
              to="/dashboard"
              className="btn btn--ghost btn--sm"
              style={{ paddingLeft: 0 }}
            >
              <ArrowLeft size={15} />
              Back to Patient Dashboard
            </Link>
          </div>

          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Badge variant="sage">
                <Lock size={13} />
                Private Participant-Only Room
              </Badge>
              <Badge variant={statusMeta.variant}>
                <Radio size={13} />
                {statusMeta.label}
              </Badge>
            </div>
            <Badge variant="neutral">Recording: OFF by default</Badge>
          </div>

          <h1 className="page-hero__title" style={{ marginTop: 0 }}>
            Secure Online Doctor Consultation
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            Appointment Reference: <strong>{appointmentId}</strong>
            {session ? ` · ${session.room.doctorName} (${session.room.hospitalName})` : ''}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {connState === 'CONSENT_REQUIRED' ? (
            <div className="grid-2">
              <Card padded="lg" className="stack-md">
                <Badge variant="blue">
                  <ShieldCheck size={14} />
                  Privacy &amp; Consent Required
                </Badge>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Before entering your private consultation room
                </h2>
                <ul className="media-card__list">
                  <li>
                    <strong>No default recording:</strong> Calls are never recorded by
                    default on JEEVAN PATH AI.
                  </li>
                  <li>
                    <strong>Restricted access:</strong> Only the authenticated patient and
                    assigned doctor for appointment <strong>{appointmentId}</strong> may
                    exchange WebRTC signaling messages.
                  </li>
                  <li>
                    <strong>Permissions:</strong> Your browser will request camera and
                    microphone access when you start.
                  </li>
                  <li>
                    <strong>Not for emergencies:</strong> If you have severe chest pain,
                    difficulty breathing, or an urgent medical emergency, seek in-person
                    hospital care immediately.
                  </li>
                </ul>

                <label className="facility-check" style={{ alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (errorMessage) setErrorMessage('');
                    }}
                    style={{ marginTop: '3px' }}
                  />
                  <span>
                    I consent to a private audio/video WebRTC consultation and acknowledge
                    that calls are not recorded by default.
                  </span>
                </label>

                {errorMessage && (
                  <p className="field__error" role="alert">
                    {errorMessage}
                  </p>
                )}

                <div className="row-wrap">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleStartConsultation}
                  >
                    <Video size={16} />
                    Start Secure Consultation
                  </Button>
                  <Link to="/hospitals" className="btn btn--secondary btn--lg">
                    <Building2 size={16} />
                    Seek In-Person Care
                  </Link>
                </div>
              </Card>

              <Card padded="lg" className="stack-sm">
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                  Honest Telehealth Transparency
                </h3>
                <p style={{ fontSize: '0.9rem', lineHeight: 1.65 }}>
                  JEEVAN PATH AI uses real WebRTC peer-to-peer media with authenticated
                  backend signaling. We never display pre-recorded clips or simulated
                  doctor video as a live consultation. If the remote doctor has not joined
                  yet, the room will clearly indicate &ldquo;Waiting for Doctor&rdquo;.
                </p>
              </Card>
            </div>
          ) : connState === 'ENDED' ? (
            <Card padded="lg" className="stack-md" style={{ maxWidth: '640px' }}>
              <Badge variant="neutral">Session Closed</Badge>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                Consultation Call Ended
              </h2>
              <p style={{ fontSize: '0.93rem' }}>
                Your camera and microphone tracks have been stopped and the private WebRTC
                session was closed cleanly.
              </p>
              <div className="row-wrap">
                <Link to="/dashboard" className="btn btn--primary">
                  Return to Patient Dashboard
                </Link>
                <Button variant="secondary" onClick={handleStartConsultation}>
                  <RefreshCw size={15} />
                  Rejoin Consultation
                </Button>
                <Link to="/hospitals" className="btn btn--ghost">
                  <Building2 size={15} />
                  Seek In-Person Care
                </Link>
              </div>
            </Card>
          ) : (
            <div className="stack-md">
              {errorMessage && (
                <div className="demo-banner" role="alert">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {mediaNotice && (
                <div className="notice-banner" role="status">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{mediaNotice}</span>
                </div>
              )}

              {/* Video Stage: Honest Remote Pane + Local Preview */}
              <div className="grid-2">
                <Card
                  padded="none"
                  style={{
                    overflow: 'hidden',
                    backgroundColor: '#1E272E',
                    color: '#FAFAF7',
                    minHeight: '320px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    position: 'relative',
                  }}
                >
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: hasRemoteVideo ? 'block' : 'none',
                    }}
                  />
                  {!hasRemoteVideo && (
                    <div
                      style={{
                        padding: 'var(--space-8)',
                        textAlign: 'center',
                        maxWidth: '420px',
                      }}
                      className="stack-sm"
                    >
                      <Badge variant="blue">
                        {session?.signalingMode === 'authenticated-http-signaling'
                          ? 'Authenticated Signaling Active'
                          : 'Waiting'}
                      </Badge>
                      <h2 style={{ color: '#FAFAF7', fontSize: '1.2rem' }}>
                        Waiting for Doctor to Join
                      </h2>
                      <p style={{ color: '#C5CFD6', fontSize: '0.86rem' }}>
                        No remote participant is connected yet. JEEVAN PATH AI never
                        displays simulated or fake doctor video as a live consultation.
                      </p>
                    </div>
                  )}
                </Card>

                <Card
                  padded="none"
                  style={{
                    overflow: 'hidden',
                    backgroundColor: '#252B30',
                    color: '#FAFAF7',
                    minHeight: '320px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    position: 'relative',
                  }}
                >
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: !videoOff && localStreamRef.current ? 'block' : 'none',
                    }}
                  />
                  {(videoOff || !localStreamRef.current) && (
                    <div style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
                      <p style={{ color: '#C5CFD6', fontSize: '0.9rem' }}>
                        {localStreamRef.current
                          ? 'Your camera is turned off'
                          : 'Local camera preview unavailable'}
                      </p>
                    </div>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '12px',
                      left: '12px',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '9999px',
                      backgroundColor: 'rgba(37,43,48,0.8)',
                      fontSize: '0.75rem',
                    }}
                  >
                    You ({user.fullName}) {audioMuted ? '· Muted' : ''}
                  </span>
                </Card>
              </div>

              {/* Call Controls Bar */}
              <Card padded="md">
                <div
                  className="row-wrap"
                  style={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div className="row-wrap">
                    <Button
                      variant={audioMuted ? 'secondary' : 'primary'}
                      onClick={handleToggleAudio}
                      disabled={!localStreamRef.current}
                    >
                      {audioMuted ? <MicOff size={16} /> : <Mic size={16} />}
                      {audioMuted ? 'Unmute Audio' : 'Mute Audio'}
                    </Button>

                    <Button
                      variant={videoOff ? 'secondary' : 'primary'}
                      onClick={handleToggleVideo}
                      disabled={!localStreamRef.current}
                    >
                      {videoOff ? <VideoOff size={16} /> : <Video size={16} />}
                      {videoOff ? 'Turn Video On' : 'Turn Video Off'}
                    </Button>

                    <Button variant="secondary" onClick={handleReconnect}>
                      <RefreshCw size={16} />
                      Reconnect
                    </Button>

                    <Button
                      variant="ghost"
                      onClick={handleEndCall}
                      style={{
                        backgroundColor: 'var(--color-error-bg)',
                        color: 'var(--color-error-text)',
                        borderColor: 'var(--color-error-border)',
                      }}
                    >
                      <PhoneOff size={16} />
                      End Call
                    </Button>
                  </div>

                  <Link to="/hospitals" className="btn btn--sage">
                    <Building2 size={15} />
                    Seek In-Person Care
                  </Link>
                </div>
              </Card>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

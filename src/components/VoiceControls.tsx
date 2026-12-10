import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2, Volume2 } from 'lucide-react';
import { authFetch } from '../lib/firebase';

interface VoiceControlProps {
  onTranscript: (text: string) => void;
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onError?: (msg: string) => void;
  disabled?: boolean;
  label?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

export const VoiceInputButton: React.FC<VoiceControlProps> = ({
  onTranscript,
  isAuthenticated,
  aiConfigured,
  onError,
  disabled,
  label = 'Speak',
}) => {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const browserTranscriptRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    browserTranscriptRef.current = '';

    // Try browser Web Speech API simultaneously for instant live feedback
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = 'en-US';
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i += 1) {
            combined += `${event.results[i][0].transcript} `;
          }
          browserTranscriptRef.current = combined.trim();
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // Fallback solely to MediaRecorder
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });

        // Prefer server-side Gemini transcription when authenticated and API is configured
        if (isAuthenticated && aiConfigured && blob.size > 500) {
          setTranscribing(true);
          try {
            const reader = new FileReader();
            const base64: string = await new Promise((resolve, reject) => {
              reader.onloadend = () => {
                const res = String(reader.result || '');
                resolve(res.split(',')[1] || '');
              };
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });

            const res = await authFetch('/api/ai/transcribe', {
              method: 'POST',
              body: JSON.stringify({ audioBase64: base64, mimeType }),
            });
            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || 'Audio transcription failed');
            }
            if (data.transcript) {
              onTranscript(data.transcript);
              setTranscribing(false);
              return;
            }
          } catch (err) {
            if (browserTranscriptRef.current) {
              onTranscript(browserTranscriptRef.current);
            } else {
              onError?.(err instanceof Error ? err.message : 'Unable to transcribe audio.');
            }
          } finally {
            setTranscribing(false);
          }
        } else if (browserTranscriptRef.current) {
          onTranscript(browserTranscriptRef.current);
        } else {
          onError?.(
            'Audio captured. Sign in with Google when AI is configured for Gemini transcription, or type directly.',
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      onError?.('Microphone permission was denied or no microphone device was found.');
    }
  };

  if (transcribing) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-[var(--bg-subtle)] text-slate-600 dark:text-slate-300 cursor-wait whitespace-nowrap shrink-0"
      >
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Transcribing</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={recording ? stopRecording : startRecording}
      aria-label={recording ? 'Stop voice recording' : 'Start voice recording'}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
        recording
          ? 'bg-rose-600 text-white hover:bg-rose-700'
          : 'bg-[var(--bg-subtle)] text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800 border border-[var(--border-surface)]'
      } disabled:opacity-50`}
    >
      {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
      <span>{recording ? 'Stop Recording' : label}</span>
    </button>
  );
};

interface SpeakTextButtonProps {
  text: string;
  isAuthenticated: boolean;
  aiConfigured: boolean;
}

export const SpeakTextButton: React.FC<SpeakTextButtonProps> = ({
  text,
  isAuthenticated,
  aiConfigured,
}) => {
  const [playing, setPlaying] = useState(false);

  const handlePlay = async () => {
    if (playing) return;
    setPlaying(true);
    try {
      if (isAuthenticated && aiConfigured) {
        const res = await authFetch('/api/ai/tts', {
          method: 'POST',
          body: JSON.stringify({ text }),
        });
        const data = await res.json();
        if (res.ok && data.audioBase64) {
          const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
          audio.onended = () => setPlaying(false);
          audio.onerror = () => setPlaying(false);
          await audio.play();
          return;
        }
      }
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.98;
        utterance.onend = () => setPlaying(false);
        utterance.onerror = () => setPlaying(false);
        window.speechSynthesis.speak(utterance);
        return;
      }
      setPlaying(false);
    } catch {
      setPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePlay}
      disabled={playing}
      aria-label="Listen to response aloud"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[var(--accent-text)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors whitespace-nowrap shrink-0"
    >
      <Volume2 className="w-3.5 h-3.5" />
      <span>{playing ? 'Playing...' : 'Listen'}</span>
    </button>
  );
};

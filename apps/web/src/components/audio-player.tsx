"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export interface TrackPreview {
  title: string;
  subtitle: string;
  previewUrl: string;
  artworkUrl?: string | null;
}

interface AudioPlayerContextValue {
  currentTrack: TrackPreview | null;
  isPlaying: boolean;
  playTrack: (track: TrackPreview) => void;
  togglePlay: () => void;
  closePlayer: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  }
  return ctx;
}

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<TrackPreview | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audio.src = currentTrack.previewUrl;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [currentTrack]);

  const playTrack = useCallback(
    (track: TrackPreview) => {
      if (currentTrack?.previewUrl === track.previewUrl && audioRef.current) {
        if (isPlaying) {
          audioRef.current.pause();
          setIsPlaying(false);
        } else {
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => undefined);
        }
        return;
      }
      setProgress(0);
      setCurrentTrack(track);
    },
    [currentTrack, isPlaying],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => undefined);
    }
  }, [isPlaying]);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    setIsPlaying(false);
    setCurrentTrack(null);
    setProgress(0);
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{ currentTrack, isPlaying, playTrack, togglePlay, closePlayer }}
    >
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) setProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(100);
        }}
      />
      {currentTrack && (
        <div className="audio-dock" role="region" aria-label="Track preview player">
          <div className="audio-dock-progress" style={{ width: `${progress}%` }} />
          <div className="audio-dock-inner">
            {currentTrack.artworkUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                className="audio-dock-art"
              />
            ) : (
              <span className="audio-dock-art audio-dock-art--blank" aria-hidden="true" />
            )}
            <div className="audio-dock-meta">
              <strong>{currentTrack.title}</strong>
              <span>{currentTrack.subtitle} · 30s preview</span>
            </div>
            <div className="audio-dock-controls">
              <button type="button" onClick={togglePlay} className="dock-btn">
                {isPlaying ? "Pause ❚❚" : "Play ▶"}
              </button>
              <button type="button" onClick={closePlayer} className="dock-btn dock-btn--ghost" aria-label="Close player">
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </AudioPlayerContext.Provider>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Maximize } from 'lucide-react';

export interface VideoPlayerProps {
  videoUrl: string;
  videoType: 'youtube' | 'file';
  title: string;
  onEnded?: () => void;
  resumeSeconds?: number;
  onTimeUpdate?: (seconds: number) => void;
}

const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2] as const;

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([\w-]{11})/,
    /(?:youtu\.be\/)([\w-]{11})/,
    /(?:youtube\.com\/embed\/)([\w-]{11})/,
    /(?:youtube\.com\/shorts\/)([\w-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export default function VideoPlayer({
  videoUrl,
  videoType,
  title,
  onEnded,
  resumeSeconds,
  onTimeUpdate,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const seekedRef = useRef(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  // Reset the resume-seek guard whenever a different video is loaded.
  useEffect(() => {
    seekedRef.current = false;
  }, [videoUrl]);

  if (!videoUrl) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
        No video available for this lesson.
      </div>
    );
  }

  if (videoType === 'youtube') {
    const videoId = extractYouTubeId(videoUrl);
    if (!videoId) {
      return (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          This YouTube link could not be played. Please ask the instructor to
          check the video URL.
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-black">
        <div className="aspect-video w-full">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <p className="truncate bg-white px-4 py-3 text-sm font-medium text-gray-900">
          {title}
        </p>
      </div>
    );
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!seekedRef.current && resumeSeconds && resumeSeconds > 0 && resumeSeconds < video.duration) {
      video.currentTime = resumeSeconds;
    }
    seekedRef.current = true;
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (el && document.fullscreenEnabled) {
      void el.requestFullscreen().catch(() => undefined);
    } else if (videoRef.current) {
      // Fallback: some mobile browsers only expose fullscreen on the video itself.
      const video = videoRef.current as HTMLVideoElement & {
        webkitEnterFullscreen?: () => void;
      };
      video.webkitEnterFullscreen?.();
    }
  };

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-xl border border-gray-200 bg-black"
    >
      <video
        ref={videoRef}
        className="aspect-video w-full"
        src={videoUrl}
        controls
        preload="metadata"
        playsInline
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget.currentTime)}
        onEnded={() => onEnded?.()}
      />
      <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-3">
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900">
          {title}
        </p>
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="Playback speed"
        >
          {PLAYBACK_RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleRateChange(rate)}
              aria-pressed={playbackRate === rate}
              className={`rounded-md px-2 py-1 text-xs font-medium ${
                playbackRate === rate
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleFullscreen}
          aria-label="Fullscreen"
          className="rounded-md bg-gray-100 p-1.5 text-gray-700 hover:bg-gray-200"
        >
          <Maximize className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

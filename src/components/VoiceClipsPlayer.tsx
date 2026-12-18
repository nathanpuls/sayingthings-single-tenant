import { useState, useRef, useEffect } from 'react';
import { Play, Pause, ChevronDown, Download } from 'lucide-react';
import ClipsList from './voice-clips/ClipsList';
import ShareModal from './voice-clips/ShareModal';

interface Clip {
    name: string;
    start: number;
    end: number;
}

interface Track {
    id: string;
    name: string;
    url: string;
    clips: Clip[];
}

interface VoiceClipsPlayerProps {
    tracks: Track[];
    themeColor?: string;
    prominentPlayback?: boolean;
    shareConfig?: { // Optional config for share links
        publicUrl: string;
        embedUrl: string;
    };
}

export default function VoiceClipsPlayer({ tracks, themeColor = '#6366f1', shareConfig, prominentPlayback = false }: VoiceClipsPlayerProps) {
    const [selectedTrack, setSelectedTrack] = useState<Track | null>(tracks.length > 0 ? tracks[0] : null);
    const [currentClipIndex, setCurrentClipIndex] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [loadedDuration, setLoadedDuration] = useState<{ trackId: string; seconds: number } | null>(null);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState("");

    // Derived state for immediate rendering to prevent flash
    const rawActiveTrack = selectedTrack;

    // Ensure there is always at least one clip (the full track) so UI doesn't break
    const activeTrack = rawActiveTrack ? {
        ...rawActiveTrack,
        clips: (rawActiveTrack.clips && rawActiveTrack.clips.length > 0)
            ? rawActiveTrack.clips
            : [{ name: rawActiveTrack.name, start: 0, end: 999999 }]
    } : null;

    const hasNamedClips = !!rawActiveTrack && rawActiveTrack.clips.some(clip =>
        rawActiveTrack.clips.length > 1 ||
        clip.name.trim().toLowerCase() !== rawActiveTrack.name.trim().toLowerCase()
    );
    const useFullTrackControls = prominentPlayback && !hasNamedClips;
    const duration = loadedDuration && loadedDuration.trackId === activeTrack?.id ? loadedDuration.seconds : 0;
    const formatTime = (seconds: number) =>
        `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

    const audioRef = useRef<HTMLAudioElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setDropdownOpen(false);
            }
        };

        if (dropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [dropdownOpen]);

    // Auto-select track when tracks load
    useEffect(() => {
        if (!selectedTrack && tracks.length > 0) {
            setSelectedTrack(tracks[0]);
        }
    }, [tracks]);

    // Track first load to prevent autoplay
    const hasLoadedRef = useRef(false);

    // Load track when selected
    useEffect(() => {
        if (activeTrack && audioRef.current && activeTrack.clips.length > 0) {
            const audio = audioRef.current;

            // Avoid reloading if it's the same track ID and we are already setup
            // This handles the reference instability of props passed from parent
            const currentSrc = audio.getAttribute('data-track-id');
            if (currentSrc === activeTrack.id) {
                return;
            }

            console.log('Loading track:', activeTrack.name, 'URL:', activeTrack.url);
            audio.src = activeTrack.url;
            audio.setAttribute('data-track-id', activeTrack.id);

            // Auto-play behavior
            audio.onloadedmetadata = () => {
                const firstClip = activeTrack.clips[0];
                console.log('Audio loaded, starting clip:', firstClip.name, 'at', firstClip.start);
                setCurrentClipIndex(0);
                audio.currentTime = firstClip.start;
                setCurrentTime(firstClip.start);

                // Only autoplay if it's NOT the first load of the component
                // OR if the user deliberately selected this track (we can assume selectedTrack implies intent if we set hasLoadedRef)

                if (hasLoadedRef.current) {
                    audio.play().then(() => {
                        console.log('Playback started');
                        setIsPlaying(true);
                    }).catch(err => {
                        console.log('Auto-play prevented:', err);
                    });
                } else {
                    // First load - do not play, just prep
                    hasLoadedRef.current = true;
                    setIsPlaying(false);
                }
            };
        }
    }, [activeTrack?.id]); // Only trigger when ID changes, not object reference

    // Spacebar to play/pause
    useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            // Leave keyboard activation of other controls to the browser.
            if (e.defaultPrevented || (e.target instanceof HTMLElement && e.target.closest('button, a, input, textarea, select, [contenteditable], [role=button]'))) return;
            if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault(); // Prevent page scroll

                const audio = audioRef.current;
                if (!audio || !activeTrack || activeTrack.clips.length === 0) return;

                if (isPlaying) {
                    audio.pause();
                    setIsPlaying(false);
                } else {
                    // If no clip is selected, start from the first one
                    if (currentClipIndex === null) {
                        setCurrentClipIndex(0);
                        audio.currentTime = activeTrack.clips[0].start;
                    }
                    audio.play();
                    setIsPlaying(true);
                }
            }
        };

        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [isPlaying, currentClipIndex, activeTrack]);

    const playClip = (index: number) => {
        const audio = audioRef.current;
        if (!audio || !activeTrack) return;

        const clip = activeTrack.clips[index];

        // If clicking the currently playing clip, pause it
        if (currentClipIndex === index && isPlaying) {
            audio.pause();
            setIsPlaying(false);
            return;
        }

        // Play the clip
        setCurrentClipIndex(index);
        if (!useFullTrackControls || audio.ended || audio.currentTime >= audio.duration - 0.2) {
            audio.currentTime = clip.start;
        }
        audio.volume = 1; // Ensure volume is up

        console.log('Attempting to play clip:', clip.name, 'Time:', audio.currentTime, 'Volume:', audio.volume, 'Paused:', audio.paused);

        // Use a promise to ensure smooth transition
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.then(() => {
                console.log('Playback started successfully');
                setIsPlaying(true);
            }).catch(error => {
                console.error('Playback error:', error);
            });
        }
    };

    // Smooth progress updates using requestAnimationFrame
    useEffect(() => {
        let animationFrameId: number;

        const updateProgress = () => {
            const audio = audioRef.current;
            if (audio && currentClipIndex !== null && activeTrack && isPlaying) {
                const clip = activeTrack.clips[currentClipIndex];
                setCurrentTime(audio.currentTime);

                // Auto-advance to next clip when current one ends
                // For clips with huge end times (999999), check if audio actually ended
                const effectiveEnd = clip.end > 10000 && audio.duration
                    ? audio.duration
                    : clip.end;

                if (audio.currentTime >= effectiveEnd - 0.2 || audio.ended) {
                    if (currentClipIndex < activeTrack.clips.length - 1) {
                        const nextClip = activeTrack.clips[currentClipIndex + 1];
                        setCurrentClipIndex(currentClipIndex + 1);
                        audio.currentTime = nextClip.start;
                    } else {
                        audio.pause();
                        setIsPlaying(false);
                        setCurrentClipIndex(null);
                        return;
                    }
                }
            }

            animationFrameId = requestAnimationFrame(updateProgress);
        };

        if (isPlaying) {
            animationFrameId = requestAnimationFrame(updateProgress);
        }

        return () => {
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
        };
    }, [isPlaying, currentClipIndex, activeTrack]);

    // Skeleton loading state if no tracks available yet
    if (tracks.length === 0) {
        return (
            <div className="relative w-full max-w-[380px] mx-auto bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
                <div className="p-4 space-y-3 animate-pulse">
                    {/* Fake Dropdown */}
                    <div className="h-[46px] bg-slate-100 rounded-xl w-full" />

                    {/* Fake Controls */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-100 rounded-full" />
                        <div className="w-10 h-10 bg-slate-200 rounded-full" />
                        <div className="w-10 h-10 bg-slate-100 rounded-full" />
                    </div>

                    {/* Fake List */}
                    <div className="space-y-2 pt-2">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-10 bg-slate-50 rounded-lg w-full" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    const playLabel = `${isPlaying ? "Pause" : "Play"}${activeTrack ? ` ${activeTrack.name.toLowerCase()} demo` : " demo"}`;

    const getHostedDownload = (track: Track) => {
        try {
            const url = new URL(track.url);
            if (url.origin !== 'https://sayingthings.s3.amazonaws.com' || !url.pathname.startsWith('/vo-audio/')) return null;
            return '/demo-download?' + new URLSearchParams({
                key: decodeURIComponent(url.pathname.slice('/vo-audio/'.length)),
                name: track.name
            }).toString();
        } catch {
            return null;
        }
    };
    const hostedDownload = activeTrack ? getHostedDownload(activeTrack) : null;
    const downloadControlClass = "grid min-h-11 w-11 shrink-0 place-items-center rounded-r-xl border-l border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:z-10 disabled:opacity-50";

    const downloadDemo = async (track: Track) => {
        if (downloading) return;
        setDownloading(true);
        setDownloadError("");

        try {
            const response = await fetch(track.url);
            if (!response.ok) throw new Error("Download failed");
            const file = await response.blob();
            if (!file.size || file.type.startsWith("text/")) throw new Error("Audio unavailable");
            const extension = ({
                "audio/wav": "wav",
                "audio/x-wav": "wav",
                "audio/mp4": "m4a",
                "audio/aac": "aac",
                "audio/ogg": "ogg",
                "audio/flac": "flac"
            } as Record<string, string>)[file.type] || "mp3";
            const name = track.name.replace(/[^a-z0-9 -]/gi, "").trim().replace(/ +/g, "-") || "Voice-Over";
            const url = URL.createObjectURL(file);
            const link = document.createElement("a");
            link.href = url;
            link.download = `Nathan-Puls-${name}-Demo.${extension}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        } catch {
            setDownloadError("Couldn’t download this demo. Try again.");
        } finally {
            setDownloading(false);
        }
    };

    const playButton = (
        <button
            type="button"
            aria-label={playLabel}
            onClick={() => playClip(currentClipIndex ?? 0)}
            className={`flex shrink-0 items-center justify-center rounded-full text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 ${prominentPlayback
                ? "h-11 w-11 bg-[#008ACB] hover:bg-[#0078B1]"
                : "w-10 h-10 bg-[var(--theme-color)] hover:opacity-90 shadow-md"}`}
        >
            {isPlaying ? (
                <Pause size={18} fill="currentColor" aria-hidden="true" />
            ) : (
                <Play size={18} fill="currentColor" aria-hidden="true" className="ml-0.5" />
            )}
        </button>
    );

    return (
        <div
            className={`relative w-full max-w-[380px] mx-auto bg-white rounded-2xl border border-slate-200 ${prominentPlayback ? "shadow-none" : "shadow-lg"}`}
            style={{ '--theme-color': themeColor } as React.CSSProperties}
        >
            <style>{`
                .voiceclips-clip-button:active,
                .voiceclips-clip-button:focus,
                .voiceclips-clip-button:focus-visible {
                    outline: none !important;
                    border-color: rgb(226 232 240) !important;
                }
            `}</style>
            <audio
                ref={audioRef}
                onDurationChange={(event) => {
                    const audio = event.currentTarget;
                    const trackId = audio.dataset.trackId;
                    if (trackId) {
                        setLoadedDuration(Number.isFinite(audio.duration) ? { trackId, seconds: audio.duration } : null);
                    }
                }}
                onPlay={prominentPlayback ? () => {
                    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
                    navigator.mediaSession.metadata = new MediaMetadata({
                        title: 'Nathan Puls',
                        artwork: [{
                            src: new URL('/images/sayingthings-now-playing.png', window.location.origin).href,
                            sizes: '768x768',
                            type: 'image/png'
                        }]
                    });
                } : undefined}
            />

            <div className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                    {prominentPlayback && activeTrack && playButton}
                    {/* Track Selector Dropdown */}
                    <div className="relative min-w-0 flex-1" ref={dropdownRef}>
                        <div className="flex rounded-xl border border-slate-200 bg-slate-50">
                            <button
                                type="button"
                                aria-expanded={dropdownOpen}
                                onClick={() => setDropdownOpen(!dropdownOpen)}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-l-xl px-4 py-3 transition-colors hover:bg-slate-100 focus-visible:z-10"
                            >
                                <span className="truncate font-semibold text-slate-900">
                                    {activeTrack?.name || 'Select a track'}
                                </span>
                                <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                            </button>
                            {prominentPlayback && activeTrack?.url && (
                                hostedDownload ? (
                                    <a className={downloadControlClass} href={hostedDownload} download
                                        aria-label={`Download ${activeTrack.name} demo`} title={`Download ${activeTrack.name} demo`}>
                                        <Download size={17} aria-hidden="true" />
                                    </a>
                                ) : <button
                                    type="button"
                                    aria-label={`Download ${activeTrack.name} demo`}
                                    title={`Download ${activeTrack.name} demo`}
                                    disabled={downloading}
                                    onClick={() => void downloadDemo(activeTrack)}
                                    className={downloadControlClass}
                                >
                                    <Download size={17} aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        {dropdownOpen && (
                            <div className={`absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-y-auto ${prominentPlayback ? "max-h-[178px]" : "max-h-64"}`}>
                                {tracks.map((track) => (
                                    <button
                                        key={track.id}
                                        onClick={() => {
                                            setSelectedTrack(track);
                                            setDropdownOpen(false);
                                        }}
                                        className={`block w-full truncate px-4 text-left hover:bg-slate-50 transition-colors ${prominentPlayback ? "h-11" : "py-3"} ${activeTrack?.id === track.id ? 'bg-[var(--theme-color)]/10 text-[var(--theme-color)] font-semibold' : 'text-slate-700'
                                            }`}
                                    >
                                        {track.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {downloadError && <p role="status" className="text-sm text-slate-600">{downloadError}</p>}

                {/* Playback Controls */}
                {!prominentPlayback && activeTrack && activeTrack.clips.length > 0 && (
                    <div className="flex flex-wrap items-center justify-start gap-3">
                        <button
                            aria-label="Previous clip"
                            onClick={() => {
                                if (currentClipIndex !== null && currentClipIndex > 0) {
                                    playClip(currentClipIndex - 1);
                                }
                            }}
                            disabled={currentClipIndex === null || currentClipIndex === 0}
                            className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                            </svg>
                        </button>

                        {playButton}

                        <button
                            aria-label="Next clip"
                            onClick={() => {
                                if (currentClipIndex !== null && activeTrack && currentClipIndex < activeTrack.clips.length - 1) {
                                    playClip(currentClipIndex + 1);
                                }
                            }}
                            disabled={currentClipIndex === null || (activeTrack && currentClipIndex === activeTrack.clips.length - 1)}
                            className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                            </svg>
                        </button>
                    </div>
                )}


                {/* Four 44px rows plus three 4px gaps. Keep this footprint for unsegmented demos too. */}
                {activeTrack && (
                    <div className={prominentPlayback ? "h-[188px]" : undefined}>
                        {useFullTrackControls ? (
                            <div className="rounded-lg border border-slate-200 p-3">
                                <input
                                    type="range"
                                    min={0}
                                    max={duration || 1}
                                    step={0.1}
                                    value={Math.min(currentTime, duration)}
                                    disabled={!duration}
                                    aria-label="Seek in demo"
                                    aria-valuetext={`${formatTime(Math.min(currentTime, duration))} of ${formatTime(duration)}`}
                                    className="block w-full accent-[#008ACB]"
                                    onChange={(event) => {
                                        const audio = audioRef.current;
                                        if (!audio || !duration) return;
                                        const position = Number(event.currentTarget.value);
                                        audio.currentTime = position;
                                        setCurrentTime(position);
                                    }}
                                />
                                <div className="mt-2 flex justify-between text-xs tabular-nums text-slate-500" aria-hidden="true">
                                    <span>{formatTime(Math.min(currentTime, duration))}</span>
                                    <span>{formatTime(duration)}</span>
                                </div>
                            </div>
                        ) : (
                            <ClipsList
                                key={activeTrack.id}
                                fitPlayer={prominentPlayback}
                                selectedTrack={activeTrack}
                                currentClipIndex={currentClipIndex}
                                isPlaying={isPlaying}
                                themeColor={themeColor}
                                audioRef={audioRef as React.RefObject<HTMLAudioElement>}
                                currentTime={currentTime}
                                setIsPlaying={setIsPlaying}
                                setCurrentClipIndex={setCurrentClipIndex}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Share Modal */}
            <ShareModal
                isOpen={showShareModal}
                onClose={() => setShowShareModal(false)}
                themeColor={themeColor}
                shareConfig={shareConfig}
            />
        </div>
    );
}

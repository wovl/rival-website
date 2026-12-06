// YouTube's own embedded player (its IFrame Player API), loaded once for whichever page needs it: the cinema's watch
// party (the recap used it for one evening, 2026-12-05, and went back to previews). Its rules, which every use here keeps to: the player is at least 200 by 200 pixels,
// it is never hidden or covered, and nothing is started in it before it is on screen.
export type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allow: boolean): void; getCurrentTime(): number; getPlayerState(): number;
  loadVideoById(o: { videoId: string; startSeconds?: number }): void; cueVideoById(o: { videoId: string; startSeconds?: number }): void;
  mute(): void; unMute(): void; setVolume(v: number): void; destroy(): void; getVideoData?(): { video_id?: string };
};
export type YTNamespace = { Player: new (el: HTMLElement, opts: unknown) => YTPlayer };
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }

let ytReady: Promise<YTNamespace> | null = null;
/** Resolves with YouTube's player once its script has loaded. Rejects when the script is blocked or takes over 12 seconds, and can then be tried again. */
export function loadYouTube(): Promise<YTNamespace> {
  ytReady ??= new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { before?.(); if (window.YT) resolve(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => reject(new Error("YouTube's player was blocked"));
    document.head.appendChild(s);
    setTimeout(() => reject(new Error("YouTube's player took too long")), 12_000);
  });
  ytReady.catch(() => { ytReady = null; });
  return ytReady;
}

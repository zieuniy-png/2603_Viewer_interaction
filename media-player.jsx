import { useState, useEffect, useRef, useCallback } from "react";

/*
 * ══════════════════════════════════════════════════
 *  Video Player – Interaction Spec Implementation
 * ══════════════════════════════════════════════════
 *
 *  States:
 *    UI_OFF        – progress bar only
 *    UI_ON_BOTTOM  – progress bar + time + sound (initial)
 *    UI_ON         – full controls (center play/pause, skip, progress)
 *    PAUSED        – paused, full UI visible, NO auto-hide
 *
 *  Interactions:
 *    Single tap    – toggle UI states
 *    Double tap    – skip ±10s (left/right) with feedback overlay only
 *    3s inactivity – auto-hide (except Paused)
 *    Timer resets  – on tap, skip, progress drag, any control
 */

// ─── State Constants ───
const S = {
  UI_OFF: "UI_OFF",
  UI_ON_BOTTOM: "UI_ON_BOTTOM",
  UI_ON: "UI_ON",
  PAUSED: "PAUSED",
};

// ─── Format time ───
function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ─── Skip Feedback Overlay ───
function SkipFeedback({ direction, visible }) {
  if (!visible) return null;
  const isForward = direction === "forward";
  return (
    <div style={{
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      display: "flex", alignItems: "center",
      justifyContent: isForward ? "flex-end" : "flex-start",
      padding: "0 50px", pointerEvents: "none", zIndex: 40,
    }}>
      <div style={{
        background: "rgba(255,255,255,0.12)",
        borderRadius: "50%", width: 90, height: 90,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        animation: "skipPop 0.6s ease-out forwards",
      }}>
        <span style={{ fontSize: 18, color: "white", fontWeight: 700, letterSpacing: 1 }}>
          {isForward ? "▶▶" : "◀◀"}
        </span>
        <span style={{ fontSize: 12, color: "rgba(255,255,255,0.9)", fontWeight: 600, marginTop: 3 }}>
          10초
        </span>
      </div>
    </div>
  );
}

// ─── SVG Icons ───
const Icon = {
  play: (size = 40) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white">
      <polygon points="6 3 20 12 6 21" />
    </svg>
  ),
  pause: (size = 40) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white">
      <rect x="5" y="3" width="4" height="18" rx="1" />
      <rect x="15" y="3" width="4" height="18" rx="1" />
    </svg>
  ),
  skipBack: () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
      <path d="M12.5 8V4L7 9l5.5 5V9.5c3.5 0 6.5 2.7 6.5 6.5s-3 6.5-6.5 6.5S6 19.3 6 16H4c0 4.6 3.9 8.5 8.5 8.5s8.5-3.9 8.5-8.5-3.9-8-8.5-8z" fill="white"/>
      <text x="8.5" y="17.5" fontSize="7.5" fontWeight="800" fill="white" fontFamily="system-ui" textAnchor="middle">10</text>
    </svg>
  ),
  skipForward: () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
      <path d="M11.5 8V4L17 9l-5.5 5V9.5C8 9.5 5 12.2 5 16s3 6.5 6.5 6.5S18 19.3 18 16h2c0 4.6-3.9 8.5-8.5 8.5S3 20.6 3 16s3.9-8-8.5-8z" fill="white" transform="scale(-1,1) translate(-24,0)"/>
      <text x="15" y="17.5" fontSize="7.5" fontWeight="800" fill="white" fontFamily="system-ui" textAnchor="middle">10</text>
    </svg>
  ),
  volumeOn: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="white"/>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
    </svg>
  ),
  volumeOff: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="white"/>
      <line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
    </svg>
  ),
  shuffle: (on) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? "#fff" : "rgba(255,255,255,0.45)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/>
      <polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>
      <line x1="4" y1="4" x2="9" y2="9"/>
    </svg>
  ),
  repeat: (on) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? "#fff" : "rgba(255,255,255,0.45)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/>
      <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
    </svg>
  ),
};

// ─── Main Component ───
export default function MediaPlayer() {
  // ── Core state ──
  const [uiState, setUiState] = useState(S.UI_ON_BOTTOM);
  const [isPlaying, setIsPlaying] = useState(true); // auto-play on entry
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);

  // ── Interaction state ──
  const [skipFeedback, setSkipFeedback] = useState({ visible: false, direction: "forward" });
  const [isDragging, setIsDragging] = useState(false);

  // ── Refs ──
  const timerRef = useRef(null);
  const animRef = useRef(null);
  const lastTickRef = useRef(Date.now());
  const progressRef = useRef(null);
  const tapTimeoutRef = useRef(null);
  const lastTapRef = useRef(0);
  const lastTapXRef = useRef(0);

  const duration = 245; // 4:05

  // ════════════════════════════════════
  //  Auto-hide Timer (3 seconds)
  // ════════════════════════════════════
  const clearAutoHide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startAutoHide = useCallback(() => {
    clearAutoHide();
    timerRef.current = setTimeout(() => {
      setUiState((prev) => {
        // Only auto-hide from UI_ON_BOTTOM and UI_ON
        if (prev === S.UI_ON_BOTTOM || prev === S.UI_ON) {
          return S.UI_OFF;
        }
        return prev;
      });
    }, 3000);
  }, [clearAutoHide]);

  // Reset timer on any interaction
  const resetTimer = useCallback(() => {
    setUiState((prev) => {
      if (prev === S.UI_ON_BOTTOM || prev === S.UI_ON) {
        startAutoHide();
      }
      return prev;
    });
  }, [startAutoHide]);

  // ════════════════════════════════════
  //  Initial entry: start auto-hide
  // ════════════════════════════════════
  useEffect(() => {
    startAutoHide();
    return () => clearAutoHide();
  }, []);

  // ════════════════════════════════════
  //  Playback Timer
  // ════════════════════════════════════
  useEffect(() => {
    if (isPlaying && !isDragging) {
      const tick = () => {
        const now = Date.now();
        const delta = (now - lastTickRef.current) / 1000;
        lastTickRef.current = now;
        setCurrentTime((t) => {
          const next = t + delta;
          if (next >= duration) {
            setIsPlaying(false);
            return duration;
          }
          return next;
        });
        animRef.current = requestAnimationFrame(tick);
      };
      lastTickRef.current = Date.now();
      animRef.current = requestAnimationFrame(tick);
    }
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, isDragging]);

  // ════════════════════════════════════
  //  Skip ±10s
  // ════════════════════════════════════
  const doSkip = useCallback((dir) => {
    setCurrentTime((t) => {
      const delta = dir === "forward" ? 10 : -10;
      return Math.max(0, Math.min(duration, t + delta));
    });
    setSkipFeedback({ visible: true, direction: dir });
    setTimeout(() => setSkipFeedback({ visible: false, direction: dir }), 700);
  }, [duration]);

  // ════════════════════════════════════
  //  Tap / Double-tap Detection
  // ════════════════════════════════════
  const handleScreenTap = useCallback((e) => {
    // Ignore taps on controls (buttons, progress bar)
    if (e.target.closest("[data-control]")) return;

    const now = Date.now();
    const x = e.clientX || e.changedTouches?.[0]?.clientX || 0;
    const timeDiff = now - lastTapRef.current;

    if (timeDiff < 300) {
      // ── Double tap ──
      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }

      // Determine left/right half
      const rect = e.currentTarget.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;

      if (x < midX) {
        doSkip("back");
      } else {
        doSkip("forward");
      }
      // Double tap: don't show full UI, keep current state
      // If UI was off, stay off (only show skip feedback)

      lastTapRef.current = 0; // reset
    } else {
      // ── Possible single tap (wait to confirm not double) ──
      lastTapRef.current = now;
      lastTapXRef.current = x;

      tapTimeoutRef.current = setTimeout(() => {
        // Confirmed single tap
        setUiState((prev) => {
          switch (prev) {
            case S.UI_OFF:
              startAutoHide();
              return S.UI_ON;
            case S.UI_ON_BOTTOM:
              startAutoHide();
              return S.UI_ON;
            case S.UI_ON:
              clearAutoHide();
              return S.UI_OFF;
            case S.PAUSED:
              clearAutoHide();
              return S.UI_OFF;
            default:
              return prev;
          }
        });
        tapTimeoutRef.current = null;
      }, 300);
    }
  }, [doSkip, startAutoHide, clearAutoHide]);

  // ════════════════════════════════════
  //  Pause / Play Button
  // ════════════════════════════════════
  const handlePlayPause = useCallback(() => {
    if (isPlaying) {
      // Playing → Paused
      setIsPlaying(false);
      setUiState(S.PAUSED);
      clearAutoHide(); // No auto-hide when paused
    } else {
      // Paused → Playing
      setIsPlaying(true);
      setUiState(S.UI_ON);
      startAutoHide();
    }
  }, [isPlaying, clearAutoHide, startAutoHide]);

  // ════════════════════════════════════
  //  Skip Button (in UI On)
  // ════════════════════════════════════
  const handleSkipBtn = useCallback((dir) => {
    doSkip(dir);
    resetTimer();
  }, [doSkip, resetTimer]);

  // ════════════════════════════════════
  //  Sound Toggle
  // ════════════════════════════════════
  const handleSoundToggle = useCallback(() => {
    setIsMuted((m) => !m);
    resetTimer();
  }, [resetTimer]);

  // ════════════════════════════════════
  //  Progress Bar Drag
  // ════════════════════════════════════
  const calcProgress = useCallback((clientX) => {
    if (!progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setCurrentTime(pct * duration);
  }, [duration]);

  const onProgressDown = useCallback((e) => {
    e.stopPropagation();
    setIsDragging(true);
    calcProgress(e.clientX);
    resetTimer();
  }, [calcProgress, resetTimer]);

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e) => calcProgress(e.clientX || e.touches?.[0]?.clientX);
    const onUp = () => { setIsDragging(false); resetTimer(); };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [isDragging, calcProgress, resetTimer]);

  // ════════════════════════════════════
  //  Derived Values
  // ════════════════════════════════════
  const pct = (currentTime / duration) * 100;
  const showProgress = true; // Always visible
  const showBottomInfo = uiState !== S.UI_OFF; // time, sound
  const showCenter = uiState === S.UI_ON || uiState === S.PAUSED;

  return (
    <>
      <style>{`
        @keyframes skipPop {
          0% { transform: scale(0.5); opacity: 0; }
          40% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 0; }
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes centerPop {
          0% { transform: translate(-50%,-50%) scale(0.7); opacity: 0; }
          60% { transform: translate(-50%,-50%) scale(1.05); opacity: 1; }
          100% { transform: translate(-50%,-50%) scale(1); opacity: 1; }
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
      `}</style>

      {/* Phone Frame */}
      <div
        onClick={handleScreenTap}
        style={{
          width: 375, height: 812,
          margin: "20px auto",
          borderRadius: 44,
          overflow: "hidden",
          position: "relative",
          background: "#0d1520",
          fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro", system-ui, sans-serif',
          userSelect: "none",
          cursor: "pointer",
          boxShadow: "0 25px 80px rgba(0,0,0,0.6)",
        }}
      >
        {/* ─── Background: Mountain Landscape ─── */}
        <div style={{
          position: "absolute", inset: 0, zIndex: 0,
          background: "linear-gradient(180deg, #6e7f95 0%, #8a9bb5 20%, #7d8ea8 35%, #5a6d87 55%, #3a4d66 70%, #1e2d42 85%, #0d1520 100%)",
        }}/>
        {/* Sunset glow */}
        <div style={{
          position: "absolute", top: "4%", left: "15%", right: "15%", height: 140,
          background: "radial-gradient(ellipse, rgba(240,170,100,0.2) 0%, transparent 70%)",
          zIndex: 1,
        }}/>
        {/* Mountain silhouette layers */}
        <svg style={{ position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 1 }}
          viewBox="0 0 375 420" preserveAspectRatio="none" width="375" height="420">
          <path d="M0,180 Q50,130 100,160 Q160,100 220,150 Q270,110 330,145 Q360,130 375,140 L375,420 L0,420Z" fill="rgba(50,65,85,0.5)"/>
          <path d="M0,230 Q70,180 140,215 Q200,170 270,210 Q320,190 375,200 L375,420 L0,420Z" fill="rgba(35,48,65,0.65)"/>
          <path d="M0,280 Q90,245 180,270 Q250,235 375,265 L375,420 L0,420Z" fill="rgba(25,36,50,0.8)"/>
          <path d="M0,330 Q100,300 200,325 Q300,305 375,330 L375,420 L0,420Z" fill="rgba(15,22,35,0.92)"/>
          <path d="M0,370 Q120,355 250,365 Q330,350 375,370 L375,420 L0,420Z" fill="#0d1520"/>
        </svg>

        {/* ─── Status Bar ─── */}
        <div style={{
          position: "relative", zIndex: 10,
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 30px 0",
          color: "white", fontSize: 15, fontWeight: 600,
        }}>
          <span>9:41</span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <svg width="17" height="12" viewBox="0 0 17 12">
              <rect x="0" y="5" width="3" height="7" rx="0.8" fill="white"/>
              <rect x="4.5" y="3" width="3" height="9" rx="0.8" fill="white"/>
              <rect x="9" y="0.5" width="3" height="11.5" rx="0.8" fill="white"/>
              <rect x="13.5" y="3" width="3" height="9" rx="0.8" fill="rgba(255,255,255,0.3)"/>
            </svg>
            <svg width="25" height="12" viewBox="0 0 25 12">
              <rect x="0" y="0.5" width="21" height="11" rx="3" stroke="white" strokeWidth="1" fill="none"/>
              <rect x="22" y="3.5" width="2" height="5" rx="1" fill="rgba(255,255,255,0.4)"/>
              <rect x="2" y="2.5" width="15" height="7" rx="1.5" fill="white"/>
            </svg>
          </div>
        </div>

        {/* ─── Close Button ─── */}
        <div style={{
          position: "absolute", top: 54, right: 20, zIndex: 15,
          width: 30, height: 30, borderRadius: "50%",
          background: "rgba(0,0,0,0.3)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, color: "white", fontWeight: 300,
        }} data-control="true" onClick={(e) => e.stopPropagation()}>
          ✕
        </div>

        {/* ─── Skip Feedback Overlay ─── */}
        <SkipFeedback direction={skipFeedback.direction} visible={skipFeedback.visible} />

        {/* ─── Center Controls (UI_ON / PAUSED only) ─── */}
        {showCenter && (
          <div
            data-control="true"
            style={{
              position: "absolute",
              top: "50%", left: "50%",
              transform: "translate(-50%,-50%)",
              zIndex: 20,
              display: "flex", alignItems: "center", gap: 36,
              animation: "centerPop 0.25s ease-out",
            }}
          >
            {/* Skip Back */}
            <button
              onClick={(e) => { e.stopPropagation(); handleSkipBtn("back"); }}
              style={{
                background: "none", border: "none", cursor: "pointer",
                padding: 8, display: "flex", alignItems: "center",
                opacity: 0.85, transition: "transform 0.1s",
              }}
              onPointerDown={(e) => e.currentTarget.style.transform = "scale(0.85)"}
              onPointerUp={(e) => e.currentTarget.style.transform = "scale(1)"}
            >
              {Icon.skipBack()}
            </button>

            {/* Play / Pause */}
            <button
              onClick={(e) => { e.stopPropagation(); handlePlayPause(); }}
              style={{
                background: "rgba(255,255,255,0.12)",
                border: "2px solid rgba(255,255,255,0.25)",
                borderRadius: "50%",
                width: 72, height: 72,
                cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                transition: "transform 0.15s, background 0.15s",
                backdropFilter: "blur(8px)",
              }}
              onPointerDown={(e) => e.currentTarget.style.transform = "scale(0.9)"}
              onPointerUp={(e) => e.currentTarget.style.transform = "scale(1)"}
            >
              {isPlaying ? Icon.pause(38) : Icon.play(38)}
            </button>

            {/* Skip Forward */}
            <button
              onClick={(e) => { e.stopPropagation(); handleSkipBtn("forward"); }}
              style={{
                background: "none", border: "none", cursor: "pointer",
                padding: 8, display: "flex", alignItems: "center",
                opacity: 0.85, transition: "transform 0.1s",
              }}
              onPointerDown={(e) => e.currentTarget.style.transform = "scale(0.85)"}
              onPointerUp={(e) => e.currentTarget.style.transform = "scale(1)"}
            >
              {Icon.skipForward()}
            </button>
          </div>
        )}

        {/* ─── Bottom Area ─── */}
        <div
          data-control="true"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            bottom: 0, left: 0, right: 0,
            zIndex: 15,
            padding: showBottomInfo ? "0 20px 44px" : "0 20px 44px",
          }}
        >
          {/* Gradient scrim (only when bottom info visible) */}
          {showBottomInfo && (
            <div style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              height: 180,
              background: "linear-gradient(transparent, rgba(0,0,0,0.55) 40%, rgba(0,0,0,0.75))",
              zIndex: -1,
              animation: "fadeIn 0.3s ease-out",
            }}/>
          )}

          {/* Shuffle / Repeat Row (only UI_ON or PAUSED) */}
          {showCenter && (
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", marginBottom: 14, padding: "0 4px",
              animation: "slideUp 0.2s ease-out",
            }}>
              <button
                onClick={() => { setShuffleOn(s => !s); resetTimer(); }}
                style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}
              >
                {Icon.shuffle(shuffleOn)}
              </button>
              <button
                onClick={() => { setRepeatOn(r => !r); resetTimer(); }}
                style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}
              >
                {Icon.repeat(repeatOn)}
              </button>
            </div>
          )}

          {/* Progress Bar (ALWAYS visible) */}
          <div style={{ padding: "0 2px" }}>
            <div
              ref={progressRef}
              onPointerDown={onProgressDown}
              style={{
                width: "100%", height: 24, cursor: "pointer",
                display: "flex", alignItems: "center",
                position: "relative", touchAction: "none",
              }}
            >
              {/* Track bg */}
              <div style={{
                position: "absolute", left: 0, right: 0, height: 3,
                borderRadius: 2, background: "rgba(255,255,255,0.2)",
              }}/>
              {/* Filled */}
              <div style={{
                position: "absolute", left: 0,
                width: `${pct}%`, height: 3,
                borderRadius: 2, background: "white",
                transition: isDragging ? "none" : "width 0.15s linear",
              }}/>
              {/* Thumb (bigger when dragging or UI visible) */}
              <div style={{
                position: "absolute",
                left: `${pct}%`,
                width: isDragging ? 16 : (uiState === S.UI_OFF ? 0 : 10),
                height: isDragging ? 16 : (uiState === S.UI_OFF ? 0 : 10),
                borderRadius: "50%", background: "white",
                transform: "translate(-50%, 0)",
                transition: isDragging ? "none" : "all 0.2s ease",
                boxShadow: "0 1px 6px rgba(0,0,0,0.3)",
              }}/>
            </div>
          </div>

          {/* Time + Sound Row (hidden in UI_OFF) */}
          {showBottomInfo && (
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", marginTop: 6, padding: "0 2px",
              animation: "fadeIn 0.25s ease-out",
            }}>
              <div style={{
                display: "flex", gap: 6, alignItems: "center",
                fontSize: 12, color: "rgba(255,255,255,0.55)",
                fontWeight: 500, fontVariantNumeric: "tabular-nums",
              }}>
                <span>{fmt(currentTime)}</span>
                <span style={{ opacity: 0.4 }}>/</span>
                <span>{fmt(duration)}</span>
              </div>
              <button
                onClick={() => handleSoundToggle()}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: 4, display: "flex", alignItems: "center",
                  opacity: 0.7,
                }}
              >
                {isMuted ? Icon.volumeOff() : Icon.volumeOn()}
              </button>
            </div>
          )}
        </div>

        {/* ─── State Debug Label (remove in production) ─── */}
        <div style={{
          position: "absolute", top: 56, left: 20, zIndex: 50,
          background: "rgba(0,0,0,0.5)", borderRadius: 8,
          padding: "4px 10px",
          fontSize: 10, color: "rgba(255,255,255,0.6)",
          fontWeight: 600, letterSpacing: 0.5,
          pointerEvents: "none",
        }}>
          {uiState} {isPlaying ? "▶" : "⏸"}
        </div>
      </div>
    </>
  );
}

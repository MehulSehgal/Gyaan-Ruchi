import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import { validateMotion } from "../engine/validation";
import type { MotionClip, PlaybackStatus, SigningLesson } from "../engine/types";
import { generateMotion } from "../services/api";
import AvatarViewer from "./AvatarViewer";

interface LessonSignerProps {
  lesson: SigningLesson;
  mode: "watch" | "sign";
}

export default function LessonSigner({ lesson, mode }: LessonSignerProps) {
  const playerRef = useRef<MotionPlayer | null>(null);
  const activeMotionRef = useRef<MotionClip | null>(null);
  const availableWordsRef = useRef<Set<string>>(new Set());
  const availableLettersRef = useRef<Set<string>>(new Set());
  const lessonMotionCacheRef = useRef(new Map<string, MotionClip | null>());
  const letterMotionCacheRef = useRef(new Map<string, MotionClip | null>());
  const lessonMotionsRef = useRef<Array<MotionClip | null>>([]);
  const lessonSequenceRef = useRef(0);
  const lessonSentenceIndexRef = useRef(0);
  const lessonWordIndexRef = useRef<number | null>(null);
  const lessonEndSentenceRef = useRef(0);
  const lessonActiveRef = useRef(false);
  const lessonModeRef = useRef(false);
  const lessonStatusRef = useRef<"idle" | "loading" | "playing" | "paused" | "ended" | "error">("idle");
  const lessonWordHasMotionRef = useRef<boolean | null>(null);
  const lessonSpeedRef = useRef(0.75);
  const spellQueueRef = useRef<Array<{ word: string; letter: string | null; isWordSign: boolean }>>([]);
  const spellIndexRef = useRef(0);
  const spellActiveRef = useRef(false);
  const missingWordTimerRef = useRef<number | null>(null);
  const missingWordTimerStartedAtRef = useRef(0);
  const missingWordTimeRemainingRef = useRef(0);

  const [lessonAssetsReady, setLessonAssetsReady] = useState(false);
  const [lettersReady, setLettersReady] = useState(false);
  const [availablePracticeWords, setAvailablePracticeWords] = useState<string[]>([]);
  const [activePracticeWord, setActivePracticeWord] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lessonSentenceIndex, setLessonSentenceIndex] = useState(0);
  const [lessonWordIndex, setLessonWordIndex] = useState<number | null>(null);
  const [lessonPlaybackStatus, setLessonPlaybackStatus] = useState<
    "idle" | "loading" | "playing" | "paused" | "ended" | "error"
  >("idle");
  const [lessonSpeed, setLessonSpeed] = useState(0.75);
  const [captionText, setCaptionText] = useState(lesson.sentences[0].caption);
  const [spellWord, setSpellWord] = useState<string | null>(null);
  const [spellLetter, setSpellLetter] = useState<string | null>(null);
  const [failedWordCard, setFailedWordCard] = useState<string | null>(null);
  const [currentMotion, setCurrentMotion] = useState<MotionClip | null>(null);

  const onAvatarReady = useCallback((_rig: AvatarRig | null, player: MotionPlayer | null) => {
    playerRef.current = player;
    if (player && activeMotionRef.current) {
      player.load(activeMotionRef.current);
      player.setSpeed(lessonSpeedRef.current);
      player.setLoop(false);
      player.play();
    }
  }, []);

  function setLessonStatus(
    status: "idle" | "loading" | "playing" | "paused" | "ended" | "error",
  ) {
    lessonStatusRef.current = status;
    setLessonPlaybackStatus(status);
  }

  function clearMissingWordTimer() {
    if (missingWordTimerRef.current !== null) {
      window.clearTimeout(missingWordTimerRef.current);
      missingWordTimerRef.current = null;
    }
  }

  function scheduleMissingWordAdvance(delay: number, sequence: number) {
    missingWordTimeRemainingRef.current = delay;
    missingWordTimerStartedAtRef.current = performance.now();
    missingWordTimerRef.current = window.setTimeout(() => {
      missingWordTimerRef.current = null;
      missingWordTimeRemainingRef.current = 0;
      if (
        sequence === lessonSequenceRef.current &&
        lessonActiveRef.current &&
        lessonStatusRef.current === "playing"
      ) {
        if (spellActiveRef.current) {
          spellIndexRef.current += 1;
          void runSpellStep(sequence);
        } else {
          advanceLessonWord(sequence);
        }
      }
    }, delay);
  }

  async function fetchWordMotion(word: string): Promise<MotionClip | null> {
    if (lessonMotionCacheRef.current.has(word)) {
      return lessonMotionCacheRef.current.get(word) ?? null;
    }
    if (!availableWordsRef.current.has(word)) {
      lessonMotionCacheRef.current.set(word, null);
      return null;
    }
    try {
      const response = await fetch(`/lesson-motions/${encodeURIComponent(word)}.json`);
      if (!response.ok) throw new Error();
      const motion: unknown = await response.json();
      if (
        !validateMotion(motion) ||
        (motion.classification !== "verified-isl" &&
          motion.classification !== "source-derived-unverified") ||
        motion.gloss.toUpperCase() !== word
      ) {
        throw new Error();
      }
      lessonMotionCacheRef.current.set(word, motion);
      return motion;
    } catch {
      lessonMotionCacheRef.current.set(word, null);
      return null;
    }
  }

  async function fetchLetterMotion(letter: string): Promise<MotionClip | null> {
    if (letterMotionCacheRef.current.has(letter)) {
      return letterMotionCacheRef.current.get(letter) ?? null;
    }
    if (!availableLettersRef.current.has(letter)) {
      letterMotionCacheRef.current.set(letter, null);
      return null;
    }
    try {
      const response = await fetch(`/lesson-motions/letters/${encodeURIComponent(letter)}.json`);
      if (!response.ok) throw new Error();
      const motion: unknown = await response.json();
      if (!validateMotion(motion) || motion.gloss.toUpperCase() !== letter) throw new Error();
      letterMotionCacheRef.current.set(letter, motion);
      return motion;
    } catch {
      letterMotionCacheRef.current.set(letter, null);
      return null;
    }
  }

  function startLessonWord(index: number, sequence: number) {
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    const sentence = lesson.sentences[lessonSentenceIndexRef.current];
    if (!sentence || index >= sentence.sign_words.length) {
      advanceLessonSentence(sequence);
      return;
    }
    const word = sentence.sign_words[index];
    const motion = lessonMotionsRef.current[index] ?? null;
    lessonWordIndexRef.current = index;
    lessonWordHasMotionRef.current = motion !== null;
    setLessonWordIndex(index);
    setCaptionText(sentence.caption);
    setCurrentMotion(motion);
    if (!motion || !playerRef.current) {
      activeMotionRef.current = null;
      playerRef.current?.clear();
      setActiveLabel(null);
      scheduleMissingWordAdvance(600 / lessonSpeedRef.current, sequence);
      return;
    }
    activeMotionRef.current = motion;
    setActiveLabel(word);
    playerRef.current.setSpeed(lessonSpeedRef.current);
    playerRef.current.setLoop(false);
    playerRef.current.loadWithBlend(motion, 0.25);
    playerRef.current.play();
  }

  function advanceLessonWord(sequence: number) {
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    clearMissingWordTimer();
    const nextWord = (lessonWordIndexRef.current ?? -1) + 1;
    const sentence = lesson.sentences[lessonSentenceIndexRef.current];
    if (sentence && nextWord < sentence.sign_words.length) {
      startLessonWord(nextWord, sequence);
      return;
    }
    advanceLessonSentence(sequence);
  }

  function advanceLessonSentence(sequence: number) {
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    clearMissingWordTimer();
    const nextSentence = lessonSentenceIndexRef.current + 1;
    if (nextSentence <= lessonEndSentenceRef.current) {
      lessonSentenceIndexRef.current = nextSentence;
      setLessonSentenceIndex(nextSentence);
      setCaptionText(lesson.sentences[nextSentence].caption);
      setLessonWordIndex(null);
      setLessonStatus("loading");
      void loadLessonSentence(nextSentence, sequence);
      return;
    }
    lessonActiveRef.current = false;
    setActiveLabel(null);
    setLessonStatus("ended");
    playerRef.current?.returnToRest(0.35);
  }

  async function loadLessonSentence(sentenceIndex: number, sequence: number) {
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    const sentence = lesson.sentences[sentenceIndex];
    if (!sentence) {
      lessonActiveRef.current = false;
      setLessonStatus("error");
      return;
    }
    lessonSentenceIndexRef.current = sentenceIndex;
    setLessonSentenceIndex(sentenceIndex);
    setCaptionText(sentence.caption);
    setLessonStatus("loading");
    const motions = await Promise.all(
      sentence.sign_words.map((word) => fetchWordMotion(word)),
    );
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    lessonMotionsRef.current = motions;
    setLessonStatus("playing");
    startLessonWord(0, sequence);
  }

  function startLessonSequence(startSentence: number, endSentence: number) {
    if (!lessonAssetsReady) return;
    stopLessonSequence();
    const sequence = lessonSequenceRef.current + 1;
    lessonSequenceRef.current = sequence;
    lessonActiveRef.current = true;
    lessonModeRef.current = true;
    lessonEndSentenceRef.current = endSentence;
    lessonSentenceIndexRef.current = startSentence;
    setFailedWordCard(null);
    setLessonSentenceIndex(startSentence);
    setCaptionText(lesson.sentences[startSentence].caption);
    setLessonStatus("loading");
    void loadLessonSentence(startSentence, sequence);
  }

  async function runSpellStep(sequence: number) {
    if (sequence !== lessonSequenceRef.current || !spellActiveRef.current) return;
    const item = spellQueueRef.current[spellIndexRef.current];
    if (!item) {
      spellActiveRef.current = false;
      setSpellWord(null);
      setSpellLetter(null);
      setActiveLabel(null);
      setLessonStatus("ended");
      playerRef.current?.returnToRest(0.35);
      return;
    }
    setSpellWord(item.word);
    setSpellLetter(item.letter);
    setCaptionText(lesson.sentences[lessonSentenceIndexRef.current].caption);
    if (item.letter !== null && !/[A-Z]/.test(item.letter)) {
      playerRef.current?.clear();
      setActiveLabel(item.letter);
      scheduleMissingWordAdvance(700 / lessonSpeedRef.current, sequence);
      return;
    }
    const motion = item.isWordSign
      ? await fetchWordMotion(item.word)
      : item.letter
        ? await fetchLetterMotion(item.letter)
        : null;
    if (sequence !== lessonSequenceRef.current || !spellActiveRef.current) return;
    if (!motion || !playerRef.current) {
      playerRef.current?.clear();
      scheduleMissingWordAdvance(700 / lessonSpeedRef.current, sequence);
      return;
    }
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    setActiveLabel(item.isWordSign ? item.word : `${item.word} (${item.letter})`);
    playerRef.current.setSpeed(lessonSpeedRef.current);
    playerRef.current.setLoop(false);
    playerRef.current.loadWithBlend(motion, item.isWordSign ? 0.25 : 0.12);
    playerRef.current.play();
  }

  function startSignEveryWord() {
    if (!lettersReady || !lessonAssetsReady) return;
    const sentence = lesson.sentences[lessonSentenceIndexRef.current];
    if (!sentence) return;
    const tokens = sentence.caption
      .toUpperCase()
      .replace(/[^A-Z0-9\s-]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    const queue: Array<{ word: string; letter: string | null; isWordSign: boolean }> = [];
    for (const token of tokens) {
      const singular =
        token.endsWith("S") && availableWordsRef.current.has(token.slice(0, -1))
          ? token.slice(0, -1)
          : token;
      if (availableWordsRef.current.has(singular)) {
        queue.push({ word: singular, letter: null, isWordSign: true });
      } else {
        for (const ch of token) {
          queue.push({ word: token, letter: ch, isWordSign: false });
        }
      }
    }
    stopLessonSequence();
    const sequence = lessonSequenceRef.current + 1;
    lessonSequenceRef.current = sequence;
    spellQueueRef.current = queue;
    spellIndexRef.current = 0;
    spellActiveRef.current = true;
    lessonActiveRef.current = true;
    lessonModeRef.current = true;
    lessonWordHasMotionRef.current = true;
    setLessonStatus("playing");
    void runSpellStep(sequence);
  }

  function stopLessonSequence() {
    lessonSequenceRef.current += 1;
    lessonActiveRef.current = false;
    lessonModeRef.current = false;
    spellActiveRef.current = false;
    clearMissingWordTimer();
    lessonWordIndexRef.current = null;
    lessonWordHasMotionRef.current = null;
    setSpellWord(null);
    setSpellLetter(null);
    setActivePracticeWord(null);
    setActiveLabel(null);
    setLessonWordIndex(null);
    setLessonStatus("idle");
  }

  async function playPracticeWord(word: string) {
    stopLessonSequence();
    setFailedWordCard(null);
    setActivePracticeWord(word);
    const motion = await fetchWordMotion(word);
    if (!motion) {
      activeMotionRef.current = null;
      setCurrentMotion(null);
      setCaptionText(word);
      setFailedWordCard(word);
      setActiveLabel(null);
      return;
    }
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    setCaptionText(word);
    setActiveLabel(word);
    if (playerRef.current) {
      playerRef.current.setSpeed(lessonSpeedRef.current);
      playerRef.current.setLoop(false);
      playerRef.current.loadWithBlend(motion, 0.25);
      playerRef.current.play();
    }
  }

  async function playSampleSentence() {
    if (busy) return;
    stopLessonSequence();
    setFailedWordCard(null);
    setBusy(true);
    try {
      const result = await generateMotion("hello how are you");
      if (
        (result.status === "generated" || result.status === "research-demo") &&
        result.motion &&
        validateMotion(result.motion)
      ) {
        activeMotionRef.current = result.motion;
        setCurrentMotion(result.motion);
        setCaptionText("hello how are you");
        setActiveLabel("HELLO YOU HOW");
        if (playerRef.current) {
          playerRef.current.setSpeed(lessonSpeedRef.current);
          playerRef.current.setLoop(false);
          playerRef.current.loadWithBlend(result.motion, 0.2);
          playerRef.current.play();
        }
      } else {
        setFailedWordCard("hello how are you");
      }
    } catch {
      setFailedWordCard("hello how are you");
    } finally {
      setBusy(false);
    }
  }

  function pause() {
    if (lessonModeRef.current && lessonActiveRef.current) {
      setLessonStatus("paused");
      if (lessonWordHasMotionRef.current) {
        playerRef.current?.pause();
      } else if (missingWordTimerRef.current !== null) {
        missingWordTimeRemainingRef.current = Math.max(
          0,
          missingWordTimeRemainingRef.current -
            (performance.now() - missingWordTimerStartedAtRef.current),
        );
        clearMissingWordTimer();
      }
    } else {
      playerRef.current?.pause();
    }
  }

  function resume() {
    if (lessonModeRef.current && lessonActiveRef.current) {
      setLessonStatus("playing");
      if (lessonWordHasMotionRef.current) {
        playerRef.current?.resume();
      } else {
        scheduleMissingWordAdvance(missingWordTimeRemainingRef.current, lessonSequenceRef.current);
      }
    } else {
      playerRef.current?.resume();
    }
  }

  function changeSpeed(speed: number) {
    lessonSpeedRef.current = speed;
    setLessonSpeed(speed);
    playerRef.current?.setSpeed(speed);
  }

  function replayCurrent() {
    if (mode === "sign") {
      if (activeMotionRef.current && playerRef.current) {
        playerRef.current.setSpeed(lessonSpeedRef.current);
        playerRef.current.setLoop(false);
        playerRef.current.loadWithBlend(activeMotionRef.current, 0.15);
        playerRef.current.play();
        setActiveLabel(activePracticeWord ?? activeMotionRef.current.gloss);
      }
      return;
    }
    startLessonSequence(lessonSentenceIndex, lessonSentenceIndex);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadManifest() {
      try {
        const res = await fetch("/lesson-motions/manifest.json");
        if (!res.ok) throw new Error();
        const manifest: unknown = await res.json();
        if (
          typeof manifest === "object" &&
          manifest !== null &&
          "words" in manifest &&
          Array.isArray(manifest.words)
        ) {
          const valid = manifest.words.filter(
            (w): w is string => typeof w === "string" && /^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/.test(w),
          );
          if (!cancelled) {
            availableWordsRef.current = new Set(valid);
            setAvailablePracticeWords([...valid].sort());
          }
        }
      } catch {
        // leave empty safely
      } finally {
        if (!cancelled) setLessonAssetsReady(true);
      }
      try {
        const lr = await fetch("/lesson-motions/letters/manifest.json");
        if (lr.ok) {
          const lm: unknown = await lr.json();
          if (
            typeof lm === "object" &&
            lm !== null &&
            "letters" in lm &&
            Array.isArray(lm.letters) &&
            lm.letters.length === 26
          ) {
            availableLettersRef.current = new Set(lm.letters as string[]);
            if (!cancelled) setLettersReady(true);
          }
        }
      } catch {
        if (!cancelled) setLettersReady(false);
      }
    }
    void loadManifest();
    return () => {
      cancelled = true;
    };
  }, [lesson]);

  useEffect(() => () => {
    lessonSequenceRef.current += 1;
    clearMissingWordTimer();
  }, []);

  const onPlaybackStatus = useCallback((status: PlaybackStatus) => {
    if (
      status === "ended" &&
      lessonModeRef.current &&
      lessonActiveRef.current &&
      lessonStatusRef.current === "playing" &&
      spellActiveRef.current
    ) {
      spellIndexRef.current += 1;
      void runSpellStep(lessonSequenceRef.current);
    } else if (
      status === "ended" &&
      lessonModeRef.current &&
      lessonActiveRef.current &&
      lessonStatusRef.current === "playing" &&
      lessonWordHasMotionRef.current
    ) {
      advanceLessonWord(lessonSequenceRef.current);
    } else if (status === "ended") {
      setActiveLabel(null);
      playerRef.current?.returnToRest(0.35);
    }
  }, []);

  const currentSentence = lesson.sentences[lessonSentenceIndex];
  const signedWords = currentSentence.sign_words.filter((w) => availableWordsRef.current.has(w));
  const chapterHasSigns = lesson.sentences.some((s) =>
    s.sign_words.some((w) => availableWordsRef.current.has(w)),
  );
  const statusText = activeLabel ? `Playing: ${activeLabel}` : "Ready";

  return (
    <section aria-label="ISL avatar lesson player" className="signer-workspace">
      <div className="signer-tools">
        {mode === "watch" ? (
          <section aria-label="Chapter lesson playback" className="lesson-playback">
            <div className="lesson-playback-topline">
              <span className="lesson-picture" role="img" aria-label={currentSentence.picture_label}>
                {currentSentence.picture}
              </span>
              <div>
                <p className="lesson-playback-kicker">
                  CHAPTER {String(lesson.chapter_number).padStart(2, "0")} · SENTENCE {lessonSentenceIndex + 1} OF {lesson.sentences.length}
                </p>
                <h3>{lesson.title}</h3>
              </div>
            </div>
            <p className="lesson-playback-caption">{currentSentence.caption}</p>
            {signedWords.length > 0 && (
              <div aria-label="Key words signed" className="lesson-word-list">
                {signedWords.map((word, idx) => {
                  const active =
                    (lessonWordIndex !== null && currentSentence.sign_words[lessonWordIndex] === word) ||
                    activePracticeWord === word ||
                    spellWord === word;
                  return (
                    <button
                      aria-current={active ? "step" : undefined}
                      className={`lesson-word-chip available${active ? " active" : ""}`}
                      key={`${word}-${idx}`}
                      onClick={() => void playPracticeWord(word)}
                      type="button"
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            )}
            {spellWord && (
              <div className="lesson-word-list" aria-label="Fingerspelling progress">
                <span className="lesson-word-chip available active">{spellWord}</span>
                {spellLetter && <span className="lesson-word-chip active">{spellLetter}</span>}
              </div>
            )}
            <div className="lesson-playback-controls">
              {chapterHasSigns && (
                <button
                  disabled={!lessonAssetsReady || lessonPlaybackStatus === "loading" || lessonPlaybackStatus === "playing"}
                  onClick={() => {
                    if (lessonPlaybackStatus === "paused") resume();
                    else startLessonSequence(0, lesson.sentences.length - 1);
                  }}
                  type="button"
                >
                  {lessonPlaybackStatus === "paused" ? "Resume" : "Play"}
                </button>
              )}
              {chapterHasSigns && (
                <button
                  className="secondary-button"
                  disabled={lessonPlaybackStatus !== "playing"}
                  onClick={pause}
                  type="button"
                >
                  Pause
                </button>
              )}
              {chapterHasSigns && (
                <button className="secondary-button" disabled={!lessonAssetsReady} onClick={replayCurrent} type="button">
                  Replay
                </button>
              )}
              {lettersReady && (
                <button
                  className="secondary-button"
                  disabled={!lessonAssetsReady || lessonPlaybackStatus === "loading"}
                  onClick={startSignEveryWord}
                  type="button"
                >
                  Sign every word
                </button>
              )}
              <button
                className="secondary-button"
                disabled={lessonSentenceIndex === 0}
                onClick={() => {
                  const prev = lessonSentenceIndex - 1;
                  if (chapterHasSigns) startLessonSequence(prev, prev);
                  else {
                    setLessonSentenceIndex(prev);
                    setCaptionText(lesson.sentences[prev].caption);
                  }
                }}
                type="button"
              >
                Previous
              </button>
              <button
                className="secondary-button"
                disabled={lessonSentenceIndex === lesson.sentences.length - 1}
                onClick={() => {
                  const next = lessonSentenceIndex + 1;
                  if (chapterHasSigns) startLessonSequence(next, next);
                  else {
                    setLessonSentenceIndex(next);
                    setCaptionText(lesson.sentences[next].caption);
                  }
                }}
                type="button"
              >
                Next
              </button>
            </div>
            <label className="lesson-speed-control" htmlFor="watch-playback-speed">
              <span>Speed <strong>{lessonSpeed.toFixed(1)}×</strong></span>
              <input
                id="watch-playback-speed"
                max={1}
                min={0.5}
                onChange={(event) => changeSpeed(Number(event.currentTarget.value))}
                step={0.1}
                type="range"
                value={lessonSpeed}
              />
            </label>
            <p className="lesson-gloss-disclaimer">ISL expert review pending</p>
          </section>
        ) : (
          <section aria-label="Word practice" className="lesson-playback">
            <p className="lesson-playback-label">Word practice</p>
            <div className="lesson-playback-controls">
              {availablePracticeWords.map((word) => (
                <button
                  className={activePracticeWord === word ? "lesson-word-chip available active" : "secondary-button"}
                  key={word}
                  onClick={() => void playPracticeWord(word)}
                  type="button"
                >
                  {word}
                </button>
              ))}
            </div>
            <div className="lesson-playback-controls">
              <button
                disabled={busy}
                onClick={() => void playSampleSentence()}
                type="button"
              >
                {busy ? "Loading…" : "Full sentence sample: hello how are you"}
              </button>
              <button
                className="secondary-button"
                disabled={!currentMotion}
                onClick={replayCurrent}
                type="button"
              >
                Replay
              </button>
            </div>
            <label className="lesson-speed-control" htmlFor="sign-playback-speed">
              <span>Speed <strong>{lessonSpeed.toFixed(1)}×</strong></span>
              <input
                id="sign-playback-speed"
                max={1}
                min={0.5}
                onChange={(event) => changeSpeed(Number(event.currentTarget.value))}
                step={0.1}
                type="range"
                value={lessonSpeed}
              />
            </label>
            <p className="lesson-gloss-disclaimer">ISL expert review pending</p>
          </section>
        )}
        {failedWordCard && (
          <div className="missing-sign-card" role="status">
            <strong>{failedWordCard}</strong>
            <span>Text fallback</span>
          </div>
        )}
      </div>

      <div className={currentMotion ? "signer-avatar has-research-motion" : "signer-avatar"}>
        <div className="signer-avatar-heading">
          <div>
            <h4>3D signing avatar</h4>
            <p>{statusText}</p>
          </div>
          <span aria-hidden="true" className="avatar-status-dot" />
        </div>
        <AvatarViewer onPlaybackStatus={onPlaybackStatus} onReady={onAvatarReady} />
        <section aria-label="Avatar captions" aria-live="polite" className="avatar-caption">
          <div className="avatar-caption-heading">
            <span aria-hidden="true">CC</span>
            <div>
              <strong>Caption</strong>
              {activeLabel && <small>{activeLabel}</small>}
            </div>
          </div>
          <p className="avatar-caption-text">{captionText}</p>
        </section>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import { validateMotion } from "../engine/validation";
import type { MotionClip, PlaybackStatus, SigningLesson } from "../engine/types";
import { generateMotion, type GenerationResult } from "../services/api";
import AnimationControls from "./AnimationControls";
import AvatarViewer from "./AvatarViewer";
import VideoExporter from "./VideoExporter";

interface LessonSignerProps {
  initialText: string;
  sampleMotionEnabled: boolean;
  lesson: SigningLesson;
}

export default function LessonSigner({
  initialText,
  sampleMotionEnabled,
  lesson,
}: LessonSignerProps) {
  const playerRef = useRef<MotionPlayer | null>(null);
  const activeMotionRef = useRef<MotionClip | null>(null);
  const lessonMotionCacheRef = useRef(new Map<string, MotionClip | null>());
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
  const missingWordTimerRef = useRef<number | null>(null);
  const missingWordTimerStartedAtRef = useRef(0);
  const missingWordTimeRemainingRef = useRef(0);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "Only exact reviewed translations or clearly labelled local research previews can animate.",
  );
  const [messageKind, setMessageKind] = useState<"info" | "error">("info");
  const [currentMotion, setCurrentMotion] = useState<MotionClip | null>(null);
  const [captionText, setCaptionText] = useState("");
  const [researchSource, setResearchSource] = useState<GenerationResult["source"]>(null);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [isLessonMode, setIsLessonMode] = useState(false);
  const [lessonAssetsReady, setLessonAssetsReady] = useState(false);
  const availableWordsRef = useRef<Set<string>>(new Set());
  const availableLettersRef = useRef<Set<string>>(new Set());
  const letterMotionCacheRef = useRef(new Map<string, MotionClip | null>());
  const spellQueueRef = useRef<Array<{ word: string; letter: string | null; isWordSign: boolean }>>([]);
  const spellIndexRef = useRef(0);
  const spellActiveRef = useRef(false);
  const [lettersReady, setLettersReady] = useState(false);
  const [spellWord, setSpellWord] = useState<string | null>(null);
  const [spellLetter, setSpellLetter] = useState<string | null>(null);
  const [availablePracticeWords, setAvailablePracticeWords] = useState<string[]>([]);
  const [activePracticeWord, setActivePracticeWord] = useState<string | null>(null);
  const [failedWordCard, setFailedWordCard] = useState<string | null>(null);
  const [lessonAssetError, setLessonAssetError] = useState("");
  const [lessonSentenceIndex, setLessonSentenceIndex] = useState(0);
  const [lessonWordIndex, setLessonWordIndex] = useState<number | null>(null);
  const [lessonWordHasMotion, setLessonWordHasMotion] = useState<boolean | null>(null);
  const [lessonPlaybackStatus, setLessonPlaybackStatus] = useState<
    "idle" | "loading" | "playing" | "paused" | "ended" | "error"
  >("idle");
  const [lessonSpeed, setLessonSpeed] = useState(0.75);
  const [lessonPlaybackMessage, setLessonPlaybackMessage] = useState(lesson.gloss_status);

  const onAvatarReady = useCallback((
    _rig: AvatarRig | null,
    player: MotionPlayer | null,
    avatarCanvas: HTMLCanvasElement | null,
  ) => {
    playerRef.current = player;
    setCanvas(avatarCanvas);
    if (player && activeMotionRef.current) {
      player.load(activeMotionRef.current);
      player.setSpeed(lessonModeRef.current ? lessonSpeedRef.current : playbackSpeed);
      player.setLoop(lessonModeRef.current ? false : loop);
      player.play();
    }
  }, [loop, playbackSpeed]);

  function setLessonStatus(
    status: "idle" | "loading" | "playing" | "paused" | "ended" | "error",
  ) {
    lessonStatusRef.current = status;
    setLessonPlaybackStatus(status);
  }

  function setLessonMode(active: boolean) {
    lessonModeRef.current = active;
    setIsLessonMode(active);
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
    setLessonWordHasMotion(motion !== null);
    setCaptionText(sentence.caption);
    setCurrentMotion(motion);

    if (!motion) {
      activeMotionRef.current = null;
      playerRef.current?.clear();
      setLessonPlaybackMessage(sentence.caption);
      scheduleMissingWordAdvance(1000 / lessonSpeedRef.current, sequence);
      return;
    }

    const player = playerRef.current;
    if (!player) {
      lessonActiveRef.current = false;
      setLessonStatus("error");
      setLessonPlaybackMessage("The 3D viewer is not ready. Reload the lesson and try again.");
      setMessageKind("error");
      return;
    }

    activeMotionRef.current = motion;
    player.setSpeed(lessonSpeedRef.current);
    player.setLoop(false);
    player.loadWithBlend(motion, 0.25);
    player.play();
    setPlaybackStatus("playing");
    setLessonPlaybackMessage(
      `${word}: playing source-derived motion marked unverified.`,
    );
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
      lessonMotionsRef.current = [];
      const sentence = lesson.sentences[nextSentence];
      setCurrentMotion(null);
      activeMotionRef.current = null;
      setCaptionText(sentence.caption);
      setLessonWordIndex(null);
      setLessonWordHasMotion(null);
      setLessonStatus("loading");
      void loadLessonSentence(nextSentence, sequence);
      return;
    }
    lessonActiveRef.current = false;
    setLessonStatus("ended");
    playerRef.current?.returnToRest(0.35);
    setLessonPlaybackMessage("Lesson playback complete. Replay a sentence or start again.");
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
      if (!response.ok) {
        throw new Error(`Could not load ${word} motion (${response.status}).`);
      }
      const motion: unknown = await response.json();
      if (
        !validateMotion(motion) ||
        (motion.classification !== "verified-isl" &&
          motion.classification !== "source-derived-unverified") ||
        motion.gloss.toUpperCase() !== word
      ) {
        throw new Error(`${word} motion is invalid or mismatched.`);
      }
      lessonMotionCacheRef.current.set(word, motion);
      return motion;
    } catch {
      lessonMotionCacheRef.current.set(word, null);
      return null;
    }
  }

  async function loadLessonSentence(sentenceIndex: number, sequence: number) {
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    const sentence = lesson.sentences[sentenceIndex];
    if (!sentence) {
      lessonActiveRef.current = false;
      setLessonStatus("error");
      setLessonPlaybackMessage("The lesson data is incomplete.");
      return;
    }
    lessonSentenceIndexRef.current = sentenceIndex;
    setLessonSentenceIndex(sentenceIndex);
    setLessonStatus("loading");
    setLessonPlaybackMessage("Loading sign motions…");
    const motions = await Promise.all(
      sentence.sign_words.map((word) => fetchWordMotion(word)),
    );
    if (sequence !== lessonSequenceRef.current || !lessonActiveRef.current) return;
    lessonMotionsRef.current = motions;
    setLessonStatus("playing");
    startLessonWord(0, sequence);
  }

  function startLessonSequence(startSentence: number, endSentence: number) {
    if (lessonAssetError) {
      setLessonStatus("error");
      setLessonPlaybackMessage(lessonAssetError);
      return;
    }
    if (!lessonAssetsReady) {
      setLessonPlaybackMessage(
        lessonAssetError || "Loading local lesson motion files. Try again in a moment.",
      );
      return;
    }
    const sequence = lessonSequenceRef.current + 1;
    lessonSequenceRef.current = sequence;
    clearMissingWordTimer();
    lessonActiveRef.current = true;
    lessonEndSentenceRef.current = endSentence;
    lessonSentenceIndexRef.current = startSentence;
    lessonWordIndexRef.current = null;
    lessonWordHasMotionRef.current = null;
    lessonMotionsRef.current = [];
    setLessonMode(true);
    setLessonStatus("loading");
    setLessonSentenceIndex(startSentence);
    setLessonWordIndex(null);
    setLessonWordHasMotion(null);
    setCurrentMotion(null);
    activeMotionRef.current = null;
    setResearchSource(null);
    setMessageKind("info");
    setMessage("Key words in ISL (unverified), not a full translation.");
    setCaptionText(lesson.sentences[startSentence].caption);
    playerRef.current?.clear();
    loadLessonSentence(startSentence, sequence);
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

  async function runSpellStep(sequence: number) {
    if (sequence !== lessonSequenceRef.current || !spellActiveRef.current) return;
    const item = spellQueueRef.current[spellIndexRef.current];
    if (!item) {
      spellActiveRef.current = false;
      setSpellWord(null);
      setSpellLetter(null);
      setLessonStatus("ended");
      playerRef.current?.returnToRest(0.35);
      setLessonPlaybackMessage("Finished signing every word. Replay or choose another sentence.");
      return;
    }
    setSpellWord(item.word);
    setSpellLetter(item.letter);
    setCaptionText(lesson.sentences[lessonSentenceIndexRef.current].caption);
    if (item.letter !== null && !/[A-Z]/.test(item.letter)) {
      playerRef.current?.clear();
      setLessonPlaybackMessage(`Showing "${item.letter}" as text.`);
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
    playerRef.current.setSpeed(lessonSpeedRef.current);
    playerRef.current.setLoop(false);
    playerRef.current.loadWithBlend(motion, item.isWordSign ? 0.25 : 0.12);
    playerRef.current.play();
    setLessonPlaybackMessage(
      item.isWordSign
        ? `${item.word}: real word sign (unverified).`
        : `${item.word} — letter ${item.letter} (Fingerspelled words, unverified).`,
    );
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
      const singular = token.endsWith("S") && availableWordsRef.current.has(token.slice(0, -1))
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
    lessonWordHasMotionRef.current = true;
    setLessonMode(true);
    setLessonStatus("playing");
    setMessage("Fingerspelled words, unverified");
    void runSpellStep(sequence);
  }

  function stopLessonSequence() {
    lessonSequenceRef.current += 1;
    lessonActiveRef.current = false;
    spellActiveRef.current = false;
    setSpellWord(null);
    setSpellLetter(null);
    clearMissingWordTimer();
    lessonWordIndexRef.current = null;
    lessonWordHasMotionRef.current = null;
    setActivePracticeWord(null);
    setLessonWordIndex(null);
    setLessonWordHasMotion(null);
    setLessonStatus("idle");
    setLessonMode(false);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadManifest() {
      try {
        const manifestResponse = await fetch("/lesson-motions/manifest.json");
        if (!manifestResponse.ok) {
          throw new Error(`Local motion manifest request failed (${manifestResponse.status}).`);
        }
        const manifest: unknown = await manifestResponse.json();
        if (
          typeof manifest !== "object" ||
          manifest === null ||
          !("words" in manifest) ||
          !Array.isArray(manifest.words) ||
          !manifest.words.every(
            (word) => typeof word === "string" && /^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/.test(word),
          )
        ) {
          throw new Error("The local motion manifest is invalid.");
        }
        if (!cancelled) {
          availableWordsRef.current = new Set(manifest.words);
          setAvailablePracticeWords([...manifest.words].sort());
          setLessonAssetError("");
          setLessonAssetsReady(true);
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
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Local lesson motion manifest could not be loaded.";
          setLessonAssetError(message);
          setLessonPlaybackMessage(message);
          setLessonStatus("error");
          setMessageKind("error");
          setLessonAssetsReady(true);
        }
      }
    }
    void loadManifest();
    return () => {
      cancelled = true;
    };
  }, [lesson]);

  useEffect(() => () => {
    lessonSequenceRef.current += 1;
    if (missingWordTimerRef.current !== null) {
      window.clearTimeout(missingWordTimerRef.current);
    }
  }, []);

  const onPlaybackStatus = useCallback((status: PlaybackStatus) => {
    setPlaybackStatus(status);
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
    } else if (status === "ended" && !lessonModeRef.current && activeMotionRef.current) {
      playerRef.current?.returnToRest(0.35);
    }
  }, []);

  async function playPracticeWord(word: string) {
    stopLessonSequence();
    setFailedWordCard(null);
    setActivePracticeWord(word);
    setResearchSource(null);
    setMessageKind("info");
    setMessage(`Loading sign for ${word}…`);
    const motion = await fetchWordMotion(word);
    if (!motion) {
      activeMotionRef.current = null;
      setCurrentMotion(null);
      setCaptionText(word);
      setFailedWordCard(word);
      setMessage(`${word}: could not load motion file. Showing text card.`);
      return;
    }
    setMessage(`${word}: playing source-derived ISL motion marked unverified.`);
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    setCaptionText(word);
    const player = playerRef.current;
    if (player) {
      player.setSpeed(playbackSpeed);
      player.setLoop(false);
      player.loadWithBlend(motion, 0.25);
      player.play();
      setPlaybackStatus(player.getPlaybackStatus());
    }
  }

  function clearMotion() {
    stopLessonSequence();
    activeMotionRef.current = null;
    setCurrentMotion(null);
    setCaptionText("");
    setResearchSource(null);
    playerRef.current?.clear();
    setPlaybackStatus("idle");
  }

  function loadMotion(motion: MotionClip, sentence: string) {
    if (
      (motion.classification !== "verified-isl" &&
        motion.classification !== "source-derived-unverified") ||
      !validateMotion(motion)
    ) {
      setMessage("The local service did not return a supported sign motion. Nothing was played.");
      setMessageKind("error");
      return;
    }
    setLessonMode(false);
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    setCaptionText(sentence.trim().replace(/\s+/g, " "));
    const player = playerRef.current;
    if (player) {
      player.load(motion);
      player.setSpeed(playbackSpeed);
      player.setLoop(loop);
      player.play();
      setPlaybackStatus(player.getPlaybackStatus());
    } else {
      setPlaybackStatus("idle");
    }
  }

  async function submitText(sentence = text.trim()) {
    sentence = sentence.trim();
    if (!sentence || busy) return;

    setText(sentence);
    clearMotion();
    setBusy(true);
    setMessageKind("info");
    setMessage("Checking locally for an exact reviewed translation or research sample…");
    try {
      const result = await generateMotion(sentence);
      setMessage(result.message);
      setResearchSource(result.status === "research-demo" ? result.source ?? null : null);
      if (
        (result.status === "generated" || result.status === "research-demo") &&
        result.motion
      ) {
        loadMotion(result.motion, sentence);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The local ISL generation service failed.");
      setMessageKind("error");
    } finally {
      setBusy(false);
    }
  }

  function play() {
    try {
      playerRef.current?.play();
      setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The verified motion could not be played.");
      setMessageKind("error");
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
      return;
    }
    playerRef.current?.pause();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function resume() {
    if (lessonModeRef.current && lessonActiveRef.current) {
      setLessonStatus("playing");
      if (lessonWordHasMotionRef.current) {
        playerRef.current?.resume();
      } else {
        scheduleMissingWordAdvance(
          missingWordTimeRemainingRef.current,
          lessonSequenceRef.current,
        );
      }
      return;
    }
    playerRef.current?.resume();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function reset() {
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  function changeSpeed(speed: number) {
    setPlaybackSpeed(speed);
    playerRef.current?.setSpeed(speed);
  }

  function changeLessonSpeed(speed: number) {
    lessonSpeedRef.current = speed;
    setLessonSpeed(speed);
    playerRef.current?.setSpeed(speed);
    if (
      lessonModeRef.current &&
      lessonActiveRef.current &&
      !lessonWordHasMotionRef.current &&
      missingWordTimerRef.current !== null
    ) {
      clearMissingWordTimer();
      scheduleMissingWordAdvance(1000 / speed, lessonSequenceRef.current);
    }
  }

  function changeLoop(nextLoop: boolean) {
    setLoop(nextLoop);
    playerRef.current?.setLoop(nextLoop);
  }

  return (
    <section aria-label="Text to ISL avatar" className="signer-workspace">
      <div className="signer-tools">
        <div className="signer-tools-heading">
          <span aria-hidden="true" className="signer-tools-icon">✳</span>
          <div>
            <label htmlFor="signer-text">
              {sampleMotionEnabled ? "What should the avatar sign?" : "English chapter summary"}
            </label>
            <p>
              {sampleMotionEnabled
                ? "Try a phrase or preview this prototype's research sample."
                : "Chapter summary · English, not an ISL translation."}
            </p>
          </div>
        </div>
        <section aria-label="Chapter lesson playback" className="lesson-playback">
          <div className="lesson-playback-topline">
            <span className="lesson-picture" role="img" aria-label={lesson.sentences[lessonSentenceIndex].picture_label}>
              {lesson.sentences[lessonSentenceIndex].picture}
            </span>
            <div>
              <p className="lesson-playback-kicker">
                CHAPTER {String(lesson.chapter_number).padStart(2, "0")} · SENTENCE {lessonSentenceIndex + 1} OF {lesson.sentences.length}
              </p>
              <h3>{lesson.title}</h3>
            </div>
          </div>
          <p className="lesson-playback-caption">
            {lesson.sentences[lessonSentenceIndex].caption}
          </p>
          {(() => {
            const signedWords = lesson.sentences[lessonSentenceIndex].sign_words.filter(
              (word) => availableWordsRef.current.has(word),
            );
            const chapterHasSigns = lesson.sentences.some((sentence) =>
              sentence.sign_words.some((word) => availableWordsRef.current.has(word)),
            );
            return (
              <>
                <p className="lesson-playback-label">
                  {chapterHasSigns
                    ? "Key words in ISL (unverified), not a full translation"
                    : "Captions only"}
                </p>
                {signedWords.length > 0 && (
                  <div aria-label="Key words signed" className="lesson-word-list">
                    {signedWords.map((word, index) => {
                      const active =
                        (lessonWordIndex !== null &&
                          lesson.sentences[lessonSentenceIndex].sign_words[lessonWordIndex] === word) ||
                        activePracticeWord === word;
                      return (
                        <button
                          aria-current={active ? "step" : undefined}
                          className={`lesson-word-chip available${active ? " active" : ""}`}
                          key={`${word}-${index}`}
                          onClick={() => playPracticeWord(word)}
                          type="button"
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="lesson-playback-controls">
                  {chapterHasSigns && (
                    <button
                      disabled={
                        !lessonAssetsReady ||
                        lessonPlaybackStatus === "loading" ||
                        lessonPlaybackStatus === "playing"
                      }
                      onClick={() => {
                        if (lessonPlaybackStatus === "paused") {
                          resume();
                        } else {
                          startLessonSequence(0, lesson.sentences.length - 1);
                        }
                      }}
                      type="button"
                    >
                      {lessonPlaybackStatus === "paused" ? "Resume" : "Play lesson"}
                    </button>
                  )}
                  {lettersReady && (
                    <button
                      disabled={!lessonAssetsReady || lessonPlaybackStatus === "loading"}
                      onClick={startSignEveryWord}
                      type="button"
                    >
                      Sign every word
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
                    <button
                      className="secondary-button"
                      disabled={!lessonAssetsReady}
                      onClick={() => startLessonSequence(lessonSentenceIndex, lessonSentenceIndex)}
                      type="button"
                    >
                      Replay sentence
                    </button>
                  )}
                  {chapterHasSigns && (
                    <button
                      className="secondary-button"
                      disabled={!lessonAssetsReady || (!activePracticeWord && lessonWordIndex === null && signedWords.length === 0)}
                      onClick={() => {
                        const word =
                          activePracticeWord ??
                          (lessonWordIndex !== null
                            ? lesson.sentences[lessonSentenceIndex].sign_words[lessonWordIndex]
                            : signedWords[0]);
                        if (word) playPracticeWord(word);
                      }}
                      type="button"
                    >
                      Replay word
                    </button>
                  )}
                  {chapterHasSigns && (
                    <button
                      className="secondary-button"
                      onClick={() => changeLessonSpeed(lessonSpeed === 0.5 ? 1 : 0.5)}
                      type="button"
                    >
                      {lessonSpeed === 0.5 ? "1× speed" : "0.5× speed"}
                    </button>
                  )}
                  <button
                    className="secondary-button"
                    disabled={!lessonAssetsReady || lessonSentenceIndex === 0}
                    onClick={() => {
                      if (chapterHasSigns) {
                        startLessonSequence(lessonSentenceIndex - 1, lessonSentenceIndex - 1);
                      } else {
                        setLessonSentenceIndex(lessonSentenceIndex - 1);
                      }
                    }}
                    type="button"
                  >
                    Previous
                  </button>
                  <button
                    className="secondary-button"
                    disabled={
                      !lessonAssetsReady || lessonSentenceIndex === lesson.sentences.length - 1
                    }
                    onClick={() => {
                      if (chapterHasSigns) {
                        startLessonSequence(lessonSentenceIndex + 1, lessonSentenceIndex + 1);
                      } else {
                        setLessonSentenceIndex(lessonSentenceIndex + 1);
                      }
                    }}
                    type="button"
                  >
                    Next
                  </button>
                </div>
              </>
            );
          })()}
          <label className="lesson-speed-control" htmlFor="lesson-playback-speed">
            <span>Speed <strong>{lessonSpeed.toFixed(1)}×</strong></span>
            <input
              id="lesson-playback-speed"
              max={1}
              min={0.5}
              onChange={(event) => changeLessonSpeed(Number(event.currentTarget.value))}
              step={0.1}
              type="range"
              value={lessonSpeed}
            />
          </label>
          {spellWord && (
            <div className="lesson-word-list" aria-label="Fingerspelling progress">
              <span className="lesson-word-chip available active">{spellWord}</span>
              {spellLetter && (
                <span className="lesson-word-chip active">{spellLetter}</span>
              )}
              <small>Fingerspelled words, unverified</small>
            </div>
          )}
          {failedWordCard && (
            <div className="missing-sign-card" role="status">
              <strong>{failedWordCard}</strong>
              <span>Motion could not be loaded</span>
              <small>Showing text card instead.</small>
            </div>
          )}
          <p
            aria-live="polite"
            className={lessonPlaybackStatus === "error" ? "lesson-playback-status error" : "lesson-playback-status"}
            role={lessonPlaybackStatus === "error" ? "alert" : "status"}
          >
            {lessonAssetsReady && !lessonAssetError
              ? lessonPlaybackMessage
              : lessonAssetError || "Loading local motion files…"}
          </p>
          <p className="lesson-gloss-disclaimer">{lesson.gloss_status}</p>
          <p className="lesson-gloss-disclaimer">
            Word-motion sources (unverified until signer-reviewed):{" "}
            <a
              href="https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded"
              rel="noreferrer"
              target="_blank"
            >
              Indian Sign Language Dictionary (data.gov.in, MIT)
            </a>
            {" · "}
            <a href="https://huggingface.co/datasets/kirandevraj/ISL-Fingerspelling" rel="noreferrer" target="_blank">
              ISL-Fingerspelling (CC BY-NC 4.0)
            </a>
            {" · "}
            <a href="https://zenodo.org/records/4010759" rel="noreferrer" target="_blank">
              INCLUDE dataset (AI4Bharat, CC BY 4.0)
            </a>.
          </p>
        </section>
        {availablePracticeWords.length > 0 && (
          <section aria-label="Word practice" className="lesson-playback">
            <p className="lesson-playback-label">Word practice · click a word to sign (unverified)</p>
            <div className="lesson-playback-controls">
              {availablePracticeWords.map((word) => (
                <button
                  className={activePracticeWord === word ? "lesson-word-chip available active" : "secondary-button"}
                  key={word}
                  onClick={() => playPracticeWord(word)}
                  type="button"
                >
                  {word}
                </button>
              ))}
            </div>
          </section>
        )}
        <textarea
          id="signer-text"
          maxLength={300}
          onChange={(event) => {
            if (sampleMotionEnabled) setText(event.currentTarget.value);
          }}
          placeholder="Enter a short English phrase"
          readOnly={!sampleMotionEnabled}
          rows={4}
          value={text}
        />
        {sampleMotionEnabled ? (
          <div className="signer-submit-row">
            <span>{text.length}/300</span>
            <button disabled={busy || !text.trim()} onClick={() => void submitText()} type="button">
              {busy ? "Checking…" : "Generate ISL animation"}
            </button>
          </div>
        ) : (
          <p className="motion-unavailable">
            Chapter-specific sign motion is not available yet.
          </p>
        )}
        {sampleMotionEnabled && (
          <button
            className="sample-motion-button"
            disabled={busy}
            onClick={() => void submitText("hello how are you")}
            type="button"
          >
            <span aria-hidden="true">▶</span> Preview unverified sample motion
          </button>
        )}
        <p className="signer-privacy-note">
          Text is sent only to the local prototype service. No external AI API is used.
        </p>
        <div
          aria-live="polite"
          className={`translation-message ${messageKind}`}
          role={messageKind === "error" ? "alert" : "status"}
        >
          <strong>
            {isLessonMode
              ? currentMotion
                ? "Lesson motion · unverified"
                : "Lesson playback"
              : currentMotion?.classification === "verified-isl"
                ? "Signer-reviewed motion"
                : currentMotion
                  ? "Research preview · unverified"
                  : "Translation status"}
          </strong>
          <span>{message}</span>
        </div>
        {currentMotion && (
          <>
            {currentMotion.classification === "verified-isl" ? (
              <p className="signer-review">
                Motion reviewed by {currentMotion.reviewed_by}. This exact match is not a general
                English-to-ISL translator.
              </p>
            ) : researchSource && (
              <p className="signer-review">
                {researchSource.attribution} · {researchSource.license}. The avatar motion was
                    retargeted locally and has not been reviewed; facial expression tracks are not
                    included in this preview.
                {" "}
                <a href={researchSource.url} rel="noreferrer" target="_blank">Dataset source</a>
              </p>
            )}
            {!isLessonMode && (
              <AnimationControls
                loop={loop}
                onLoopChange={changeLoop}
                onPause={pause}
                onPlay={play}
                onReset={reset}
                onResume={resume}
                onSpeedChange={changeSpeed}
                speed={playbackSpeed}
                status={playbackStatus}
              />
            )}
          </>
        )}
        {!currentMotion && !isLessonMode && (
          <p className="signer-empty-note">
            {sampleMotionEnabled
              ? "The exact local research sample is “hello how are you.” Other unsupported text leaves the avatar neutral; this sample is not a verified ISL translation."
              : "No signer-reviewed motion is installed for this chapter. The avatar remains neutral instead of guessing signs."}
          </p>
        )}
        <VideoExporter canvas={canvas} />
      </div>

      <div className={
        currentMotion?.classification === "verified-isl"
          ? "signer-avatar has-motion"
          : currentMotion
            ? "signer-avatar has-research-motion"
            : "signer-avatar"
      }>
        <div className="signer-avatar-heading">
          <div>
            <h4>3D signing avatar</h4>
            <p>
              {currentMotion?.classification === "verified-isl"
                ? "Playing reviewed motion"
                : isLessonMode && lessonWordHasMotion === false
                  ? "Captions only"
                  : isLessonMode && lessonPlaybackStatus === "playing"
                    ? "Playing chapter lesson"
                    : currentMotion
                  ? "Playing unverified source-derived motion"
                  : "Waiting for sign data"}
            </p>
          </div>
          <span aria-hidden="true" className="avatar-status-dot" />
        </div>
        <AvatarViewer onPlaybackStatus={onPlaybackStatus} onReady={onAvatarReady} />
        <section aria-label="Avatar captions" aria-live="polite" className="avatar-caption">
          <div className="avatar-caption-heading">
            <span aria-hidden="true">CC</span>
            <div>
              <strong>What the avatar is saying</strong>
              <small>English caption</small>
            </div>
          </div>
          <p className="avatar-caption-text">
            {isLessonMode
              ? lesson.sentences[lessonSentenceIndex].caption
              : currentMotion
              ? captionText
              : text.trim()
                ? "No matching sign motion is available for this phrase."
                : "Enter a phrase or preview the sample to see its caption."}
          </p>
          {isLessonMode && lessonWordIndex !== null ? (
            <p className="avatar-caption-gloss">
              Draft word <span>{lesson.sentences[lessonSentenceIndex].sign_words[lessonWordIndex]}</span>
            </p>
          ) : currentMotion && !isLessonMode ? (
            <p className="avatar-caption-gloss">
              ISL gloss <span>{currentMotion.gloss}</span>
            </p>
          ) : null}
        </section>
      </div>
    </section>
  );
}

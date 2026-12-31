import { useState } from "react";
import invisibleWorldLessonJson from "../data/invisible-living-world/lesson.json";
import LessonSigner from "./LessonSigner";
import LocalReferenceVideo from "./LocalReferenceVideo";

const steps = ["Learn", "See it", "Watch it", "Sign it", "Check it"] as const;

const chapters = [
  { id: "chapter-1", title: "Exploring the Investigative World of Science" },
  { id: "invisible-living-world", title: "The Invisible Living World: Beyond Our Naked Eye" },
  { id: "chapter-3", title: "Health: The Ultimate Treasure" },
  { id: "chapter-4", title: "Electricity: Magnetic and Heating Effects" },
  { id: "chapter-5", title: "Exploring Forces" },
  { id: "chapter-6", title: "Pressure, Winds, Storms, and Cyclones" },
  { id: "chapter-7", title: "Particulate Nature of Matter" },
  { id: "chapter-8", title: "Nature of Matter: Elements, Compounds, and Mixtures" },
  { id: "chapter-9", title: "The Amazing World of Solutes, Solvents, and Solutions" },
  { id: "chapter-10", title: "Light: Mirrors and Lenses" },
  { id: "chapter-11", title: "Keeping Time with the Skies" },
  { id: "chapter-12", title: "How Nature Works in Harmony" },
  { id: "chapter-13", title: "Our Home: Earth, a Unique Life-Sustaining Planet" },
];

const microorganismQuestions = [
  {
    picture: "🔬",
    prompt: "Which tool helps us see many microorganisms?",
    options: [
      { picture: "🔬", label: "A microscope" },
      { picture: "📏", label: "A ruler" },
      { picture: "🌡️", label: "A thermometer" },
    ],
    answer: 0,
    explanation: "A microscope makes many very small living things easier to observe.",
  },
  {
    picture: "🍞",
    prompt: "What can yeast help bread dough do?",
    options: [
      { picture: "⬆️", label: "Rise" },
      { picture: "🧊", label: "Freeze" },
      { picture: "💧", label: "Turn into water" },
    ],
    answer: 0,
    explanation: "Yeast makes gas that helps bread dough rise.",
  },
  {
    picture: "🧼",
    prompt: "Which action helps limit the spread of germs?",
    options: [
      { picture: "🧼", label: "Wash hands with clean water" },
      { picture: "🚰", label: "Drink dirty water" },
      { picture: "👐", label: "Skip handwashing" },
    ],
    answer: 0,
    explanation: "Handwashing with clean water helps limit the spread of germs.",
  },
] as const;

export default function LessonExperience() {
  const [activeChapterId, setActiveChapterId] = useState("invisible-living-world");
  const [activeStep, setActiveStep] = useState(3);
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() => new Set([3]));
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null]);
  const [practised, setPractised] = useState(false);

  function goToStep(index: number) {
    setActiveStep(index);
    setVisitedSteps((visited) => new Set(visited).add(index));
  }

  function answerQuestion(questionIndex: number, optionIndex: number) {
    setAnswers((current) =>
      current.map((answer, index) => index === questionIndex ? optionIndex : answer),
    );
  }

  const currentChapterNumber = invisibleWorldLessonJson.chapter_number;
  const chapterTitle = chapters[1].title;
  const lessonTitle = invisibleWorldLessonJson.title;
  const lessonDescription =
    "Explore the tiny living things around us and discover how some microorganisms help people and nature.";
  const signerText =
    "Microorganisms are tiny living things. Some help make food; others can cause disease.";
  const activeQuestions = microorganismQuestions;
  const quizComplete = activeQuestions.every((question, index) => answers[index] === question.answer);

  function selectChapter(chapterId: string) {
    setActiveChapterId(chapterId);
    setActiveStep(3);
    setVisitedSteps(new Set([3]));
    setAnswers([null, null, null]);
    setPractised(false);
  }

  return (
    <section aria-labelledby="lesson-title" className="lesson-shell">
      <aside aria-label="Class 8 Science chapters" className="chapter-sidebar">
        <div className="chapter-sidebar-heading">
          <span className="chapter-sidebar-icon" aria-hidden="true">✳</span>
          <div>
            <p className="chapter-sidebar-kicker">YOUR LIBRARY</p>
            <h2>Class 8 Science</h2>
          </div>
        </div>
        <p className="chapter-library-status">1 of 13 chapters ready</p>
        <nav aria-label="Chapter menu" className="chapter-list">
          {chapters.map((chapter, index) => {
            const available = index === 1;
            const active = activeChapterId === chapter.id;
            return (
              <button
                aria-current={active ? "page" : undefined}
                className={active ? "chapter-link active" : "chapter-link"}
                disabled={!available}
                key={chapter.id}
                onClick={() => selectChapter(chapter.id)}
                type="button"
              >
                <span className="chapter-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="chapter-link-copy">
                  <span>{chapter.title}</span>
                  {!available && <small>Coming soon</small>}
                </span>
                {active && <span aria-hidden="true" className="chapter-current-mark">●</span>}
              </button>
            );
          })}
        </nav>
        <p className="chapter-sidebar-note">
          More chapter lessons will be added after educator review.
        </p>
      </aside>

      <div className="lesson-main">
        <div className="lesson-intro">
          <div className="lesson-intro-copy">
            <p className="eyebrow">
              CHAPTER {String(currentChapterNumber).padStart(2, "0")} · CLASS 8 SCIENCE
            </p>
            <h2 id="lesson-title">{lessonTitle}</h2>
            <p>{lessonDescription}</p>
          </div>
          <div className="lesson-meta">
            <span>◷ &nbsp;5 minute lesson</span>
            <span>◉ &nbsp;Camera-free</span>
            <span className="review-needed">Draft · educator review needed</span>
          </div>
        </div>

        <div className="lesson-progress" aria-label="Lesson progress">
          <div className="lesson-progress-track" aria-hidden="true">
            <span style={{ width: `${(visitedSteps.size / steps.length) * 100}%` }} />
          </div>
          <span>{visitedSteps.size} of {steps.length} sections explored</span>
        </div>

        <nav aria-label="Lesson sections" className="lesson-step-nav">
          {steps.map((step, index) => (
            <button
              aria-current={activeStep === index ? "step" : undefined}
              className={activeStep === index ? "lesson-step active" : "lesson-step"}
              key={step}
              onClick={() => goToStep(index)}
              type="button"
            >
              <span className="step-number">{visitedSteps.has(index) ? "✓" : index + 1}</span>
              {step}
            </button>
          ))}
        </nav>

        <div className="lesson-content" aria-live="polite">
          {activeStep === 0 && (
          <section className="lesson-card" aria-labelledby="learn-heading">
            <p className="lesson-kicker">01 · LEARN</p>
            <h3 id="learn-heading">Life too small to see with our eyes</h3>
            <p>
              Microorganisms are tiny living things. Many are too small to see without a
              microscope. They live in places such as soil, water, and air.
            </p>
            <p>
              Some microorganisms help make foods such as curd and bread. Others break down
              dead matter, while some can cause disease.
            </p>
            <div className="key-idea">
              <span aria-hidden="true">✦</span>
              <p><strong>Remember:</strong> microorganisms can help us, recycle matter, or cause illness.</p>
            </div>
            <p className="lesson-source-note">
              Simplified lesson draft. Check it against the NCERT chapter and review its language
              with Deaf educators before classroom use.
            </p>
          </section>
          )}

          {activeStep === 1 && (
          <section className="lesson-card" aria-labelledby="visual-heading">
            <p className="lesson-kicker">02 · SEE IT</p>
            <h3 id="visual-heading">Microorganisms are all around us</h3>
            <p>Some are useful in food, some recycle dead matter, and some can cause illness.</p>
            <div className="microorganism-visuals">
              <article>
                <span aria-label="Microscope" role="img">🔬</span>
                <strong>Too tiny to see</strong>
                <p>A microscope helps us observe many microorganisms.</p>
              </article>
              <article>
                <span aria-label="Milk and curd" role="img">🥛</span>
                <strong>Helpful in food</strong>
                <p>Some bacteria help turn milk into curd.</p>
              </article>
              <article>
                <span aria-label="Handwashing" role="img">🧼</span>
                <strong>Clean hands help</strong>
                <p>Handwashing helps limit the spread of germs.</p>
              </article>
            </div>
            <p className="lesson-source-note">
              Illustrations are visual cues, not depictions of a specific microorganism.
            </p>
          </section>
          )}

          {activeStep === 2 && (
          <section className="lesson-card" aria-labelledby="watch-heading">
            <p className="lesson-kicker">03 · WATCH IT</p>
            <h3 id="watch-heading">Watch a signer explain {chapterTitle}</h3>
            <p>
              No signer-reviewed ISL clip is bundled for {chapterTitle} yet. If you have permission
              to use a suitable clip, open it from this device below.
            </p>
            <LocalReferenceVideo />
            <p className="lesson-source-note">
              A local clip stays in this browser. Uploading a clip here does not verify its ISL,
              create captions, or translate the lesson.
            </p>
          </section>
          )}

          {activeStep === 3 && (
          <section className="lesson-card" aria-labelledby="practice-heading">
            <p className="lesson-kicker">04 · SIGN IT</p>
            <h3 id="practice-heading">Explore the lesson with a signing avatar</h3>
            <p>
              Play the eight-sentence lesson using only motion files installed on this device.
              Draft words without a matching clip appear as text cards; the avatar never guesses.
            </p>
            <LessonSigner
              key={activeChapterId}
              lesson={invisibleWorldLessonJson}
              initialText={signerText}
              sampleMotionEnabled
            />
            <h4 className="practice-heading">Practise at your own pace</h4>
            <div className="practice-prompt">
              <span className="practice-label">MEANING TO PRACTISE · ENGLISH, NOT AN ISL GLOSS</span>
              <p>
                Microorganisms are tiny living things. Some help make food; others can cause disease.
              </p>
            </div>
            <p>
              Practise this idea using signs taught by your teacher or signer. You can practise
              without a camera; this activity does not record or score your signing.
            </p>
            <div className="practice-actions">
              <button className="secondary-button" onClick={() => setPractised(false)} type="button">
                Review the meaning
              </button>
              <button onClick={() => setPractised(true)} type="button">
                I practised this idea
              </button>
            </div>
            {practised && (
              <p className="practice-feedback" role="status">
                Nice work practising. Remember that microorganisms may help make food, recycle dead
                matter, or cause illness.
              </p>
            )}
          </section>
          )}

          {activeStep === 4 && (
          <section className="lesson-card" aria-labelledby="check-heading">
            <p className="lesson-kicker">05 · CHECK IT</p>
            <h3 id="check-heading">What do you remember?</h3>
            <p>Choose an answer to get an explanation. You can change your answer and try again.</p>
            <div className="quiz-list">
              {activeQuestions.map((question, questionIndex) => {
                const selected = answers[questionIndex];
                const isCorrect = selected === question.answer;
                return (
                  <fieldset className="quiz-question" key={question.prompt}>
                    <legend>
                      <span aria-hidden="true" className="quiz-question-picture">{question.picture}</span>
                      {questionIndex + 1}. {question.prompt}
                    </legend>
                    {question.options.map((option, optionIndex) => (
                      <label className="quiz-option" key={option.label}>
                        <input
                          checked={selected === optionIndex}
                          name={`lesson-question-${questionIndex}`}
                          onChange={() => answerQuestion(questionIndex, optionIndex)}
                          type="radio"
                        />
                        <span aria-hidden="true" className="quiz-option-picture">{option.picture}</span>
                        <span>{option.label}</span>
                      </label>
                    ))}
                    {selected !== null && (
                      <p className={isCorrect ? "quiz-feedback correct" : "quiz-feedback"}>
                        <strong>{isCorrect ? "That’s right. " : "Not quite. "}</strong>
                        {question.explanation}
                      </p>
                    )}
                  </fieldset>
                );
              })}
            </div>
            {quizComplete && (
              <div className="lesson-complete" role="status">
                <strong>Lesson check complete</strong>
                <span>You got all three answers right. You can revisit any section using the lesson tabs.</span>
              </div>
            )}
          </section>
          )}
        </div>

        <div className="lesson-navigation">
          <button
            className="secondary-button"
            disabled={activeStep === 0}
            onClick={() => goToStep(activeStep - 1)}
            type="button"
          >
            Previous
          </button>
          <span>Section {activeStep + 1} of {steps.length}</span>
          <button
            disabled={activeStep === steps.length - 1}
            onClick={() => goToStep(activeStep + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

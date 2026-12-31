import { useState } from "react";
import LessonSigner from "./LessonSigner";
import LocalReferenceVideo from "./LocalReferenceVideo";

const steps = ["Learn", "See it", "Watch it", "Sign it", "Check it"] as const;

const chapters = [
  { id: "crop-production", title: "Crop Production and Management" },
  { id: "microorganisms", title: "Microorganisms: Friend and Foe" },
  { id: "coming-soon-3", title: "Synthetic Fibres and Plastics" },
  { id: "coming-soon-4", title: "Materials: Metals and Non-Metals" },
  { id: "coming-soon-5", title: "Coal and Petroleum" },
  { id: "coming-soon-6", title: "Combustion and Flame" },
  { id: "coming-soon-7", title: "Conservation of Plants and Animals" },
  { id: "coming-soon-8", title: "Cell - Structure and Functions" },
  { id: "coming-soon-9", title: "Reproduction in Animals" },
  { id: "coming-soon-10", title: "Reaching the Age of Adolescence" },
  { id: "coming-soon-11", title: "Force and Pressure" },
  { id: "coming-soon-12", title: "Friction" },
  { id: "coming-soon-13", title: "Sound" },
  { id: "coming-soon-14", title: "Chemical Effects of Electric Current" },
  { id: "coming-soon-15", title: "Some Natural Phenomena" },
  { id: "coming-soon-16", title: "Light" },
  { id: "coming-soon-17", title: "Stars and the Solar System" },
  { id: "coming-soon-18", title: "Pollution of Air and Water" },
];

const cropQuestions = [
  {
    prompt: "Why do farmers loosen and turn the soil?",
    options: [
      "To help roots grow and let air and water reach them",
      "To stop seeds from growing",
      "To remove all nutrients from the field",
    ],
    answer: 0,
    explanation:
      "Loosening the soil makes it easier for roots to grow and helps air and water enter the soil.",
  },
  {
    prompt: "What does irrigation mean?",
    options: [
      "Harvesting ripe crops",
      "Supplying water to crops",
      "Removing weeds from a field",
    ],
    answer: 1,
    explanation:
      "Irrigation is the artificial supply of water to crops when they need it.",
  },
] as const;

const cropStages = [
  {
    title: "Prepare the soil",
    description: "Loosen the soil and mix in manure to support healthy growth.",
  },
  {
    title: "Sow healthy seeds",
    description: "Plant good seeds at a suitable depth and distance.",
  },
  {
    title: "Care for the crop",
    description: "Water the field, add nutrients, and remove weeds.",
  },
  {
    title: "Harvest and store",
    description: "Harvest mature crops, dry grains, and store them safely.",
  },
] as const;

const microorganismQuestions = [
  {
    prompt: "What helps milk turn into curd?",
    options: [
      "Helpful bacteria growing in the milk",
      "Removing all the water from the milk",
      "Freezing the milk until it is hard",
    ],
    answer: 0,
    explanation:
      "Lactobacillus bacteria grow in warm milk and help it set into curd.",
  },
  {
    prompt: "Why is the milk kept in a warm place?",
    options: [
      "Warmth helps the bacteria grow",
      "Warmth removes the bacteria",
      "Warmth changes the milk into ice",
    ],
    answer: 0,
    explanation:
      "A warm place helps the useful bacteria grow. They make lactic acid, which helps the milk set.",
  },
] as const;

export default function LessonExperience() {
  const [activeChapterId, setActiveChapterId] = useState("crop-production");
  const [activeStep, setActiveStep] = useState(3);
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() => new Set([3]));
  const [answers, setAnswers] = useState<(number | null)[]>([null, null]);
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

  const isCropChapter = activeChapterId === "crop-production";
  const currentChapterNumber = isCropChapter ? 1 : 2;
  const chapterTitle = isCropChapter ? chapters[0].title : chapters[1].title;
  const lessonTitle = isCropChapter ? chapterTitle : "How does milk become curd?";
  const lessonDescription = isCropChapter
    ? "Follow a crop from a prepared field to a safe harvest, one clear step at a time."
    : "Meet the helpful bacteria behind curd, explore the science, and learn at your own pace.";
  const signerText = isCropChapter
    ? "Farmers prepare soil, sow healthy seeds, care for crops, and harvest them."
    : "Bacteria change milk into curd.";
  const activeQuestions = isCropChapter ? cropQuestions : microorganismQuestions;
  const quizComplete = activeQuestions.every((question, index) => answers[index] === question.answer);

  function selectChapter(chapterId: string) {
    setActiveChapterId(chapterId);
    setActiveStep(3);
    setVisitedSteps(new Set([3]));
    setAnswers([null, null]);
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
        <p className="chapter-library-status">2 of 18 chapters ready</p>
        <nav aria-label="Chapter menu" className="chapter-list">
          {chapters.map((chapter, index) => {
            const available = index < 2;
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
            {isCropChapter ? (
              <>
                <h3 id="learn-heading">From a prepared field to a healthy harvest</h3>
                <p>
                  A crop is a group of the same kind of plants grown in a field. Farmers follow
                  several steps to help crops grow and protect the harvest.
                </p>
                <p>
                  They prepare the soil, sow healthy seeds, add nutrients, water the field, remove
                  weeds, and protect plants from pests. When the crop is mature, it is harvested,
                  dried, and stored safely.
                </p>
                <div className="key-idea">
                  <span aria-hidden="true">✦</span>
                  <p><strong>Remember:</strong> prepare → sow → care → harvest → store</p>
                </div>
              </>
            ) : (
              <>
                <h3 id="learn-heading">Tiny helpers can change our food</h3>
                <p>
                  Some bacteria are useful. When a little curd is mixed into warm milk, bacteria called
                  <em> Lactobacillus</em> grow in the milk.
                </p>
                <p>
                  They make lactic acid. The acid helps the milk proteins join together, so the milk
                  becomes thick curd. This is one way microorganisms help us.
                </p>
                <div className="key-idea">
                  <span aria-hidden="true">✦</span>
                  <p><strong>Remember:</strong> helpful bacteria + warm milk → curd</p>
                </div>
              </>
            )}
            <p className="lesson-source-note">
              Simplified lesson draft. Please review the lesson and its language with Deaf educators
              before classroom use.
            </p>
          </section>
          )}

          {activeStep === 1 && (
          <section className="lesson-card" aria-labelledby="visual-heading">
            <p className="lesson-kicker">02 · SEE IT</p>
            {isCropChapter ? (
              <>
                <h3 id="visual-heading">The crop journey</h3>
                <p>Follow four important stages from the field to the grain store.</p>
                <ol aria-label="Crop production stages" className="crop-flow">
                  {cropStages.map((stage, index) => (
                    <li className="crop-step" key={stage.title}>
                      <span className="crop-step-number">{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <h4>{stage.title}</h4>
                        <p>{stage.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="lesson-source-note">
                  The timing and exact practices can vary by crop, soil, and local conditions.
                </p>
              </>
            ) : (
              <>
                <h3 id="visual-heading">Follow the change</h3>
                <p>See how useful bacteria help warm milk set into curd.</p>
                <div
                  aria-label="Warm milk with helpful Lactobacillus bacteria becomes curd"
                  className="curd-visual"
                  role="img"
                >
                  <div className="visual-stage">
                    <div aria-hidden="true" className="milk-illustration">
                      <span className="milk-neck" />
                      <span className="milk-body">MILK</span>
                    </div>
                    <strong>Warm milk</strong>
                  </div>
                  <span aria-hidden="true" className="visual-arrow">+</span>
                  <div className="visual-stage">
                    <div aria-hidden="true" className="bacteria-cluster">
                      <span /><span /><span /><span />
                    </div>
                    <strong>Helpful bacteria</strong>
                    <small>Lactobacillus</small>
                  </div>
                  <span aria-hidden="true" className="visual-arrow">→</span>
                  <div className="visual-stage">
                    <div aria-hidden="true" className="curd-illustration">
                      <span />
                    </div>
                    <strong>Curd forms</strong>
                    <small>Lactic acid helps milk set</small>
                  </div>
                </div>
                <div className="visual-caption">
                  <span>Warmth helps bacteria grow</span>
                  <span>They make lactic acid</span>
                  <span>The milk proteins set</span>
                </div>
              </>
            )}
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
              {isCropChapter
                ? "This chapter's English summary is ready to caption. No signer-reviewed Crop Production motion is installed, so the avatar will not guess the signs."
                : "Check a phrase for an exact signer-reviewed translation, or preview the clearly labelled ISLVT research sample. Unsupported text is never guessed."}
            </p>
            <LessonSigner
              key={activeChapterId}
              initialText={signerText}
              sampleMotionEnabled={!isCropChapter}
            />
            <h4 className="practice-heading">Practise at your own pace</h4>
            <div className="practice-prompt">
              <span className="practice-label">MEANING TO PRACTISE · ENGLISH, NOT AN ISL GLOSS</span>
              <p>
                {isCropChapter
                  ? "Farmers prepare soil, sow seeds, care for crops, and harvest when they are mature."
                  : "Helpful bacteria in warm milk help curd form."}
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
                {isCropChapter
                  ? "Nice work practising. Check the sequence: prepare the soil, sow seeds, care for the crop, then harvest and store it."
                  : "Nice work practising. Check the idea: helpful bacteria grow in warm milk and make lactic acid, which helps the milk set into curd."}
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
                    <legend>{questionIndex + 1}. {question.prompt}</legend>
                    {question.options.map((option, optionIndex) => (
                      <label className="quiz-option" key={option}>
                        <input
                          checked={selected === optionIndex}
                          name={`lesson-question-${questionIndex}`}
                          onChange={() => answerQuestion(questionIndex, optionIndex)}
                          type="radio"
                        />
                        <span>{option}</span>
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
                <span>You got both answers right. You can revisit any section using the lesson tabs.</span>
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

import { useState } from "react";
import LessonSigner from "./LessonSigner";
import LocalReferenceVideo from "./LocalReferenceVideo";

const steps = ["Learn", "See it", "Watch it", "Sign it", "Check it"] as const;

const questions = [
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
  const [activeStep, setActiveStep] = useState(0);
  const [visitedSteps, setVisitedSteps] = useState<Set<number>>(() => new Set([0]));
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

  const quizComplete = questions.every((question, index) => answers[index] === question.answer);

  return (
    <section aria-labelledby="lesson-title" className="lesson-shell">
      <div className="lesson-intro">
        <div className="lesson-intro-copy">
          <p className="eyebrow">CLASS 8 · SCIENCE · MICROORGANISMS</p>
          <h2 id="lesson-title">How does milk become curd?</h2>
          <p>
            Learn what helpful bacteria do, explore a simple visual, and practise at your own pace.
          </p>
        </div>
        <div className="lesson-meta">
          <span>About 5 minutes</span>
          <span>Camera-free practice</span>
          <span className="review-needed">Lesson draft · educator review needed</span>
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
            <p className="lesson-source-note">
              Simplified lesson draft. Please review the lesson and its language with Deaf educators
              before classroom use.
            </p>
          </section>
        )}

        {activeStep === 1 && (
          <section className="lesson-card" aria-labelledby="visual-heading">
            <p className="lesson-kicker">02 · SEE IT</p>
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
          </section>
        )}

        {activeStep === 2 && (
          <section className="lesson-card" aria-labelledby="watch-heading">
            <p className="lesson-kicker">03 · WATCH IT</p>
            <h3 id="watch-heading">Watch a signer explain the idea</h3>
            <p>
              No signer-reviewed ISL clip is bundled with this prototype yet. If you have permission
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
            <h3 id="practice-heading">See the text in a signing avatar</h3>
            <p>
              Enter an English phrase to check for an exact signer-reviewed translation. Only
              verified motion data can move the avatar; unsupported text is never guessed.
            </p>
            <LessonSigner />
            <h4 className="practice-heading">Practise at your own pace</h4>
            <div className="practice-prompt">
              <span className="practice-label">MEANING TO PRACTISE · ENGLISH, NOT AN ISL GLOSS</span>
              <p>Helpful bacteria in warm milk help curd form.</p>
            </div>
            <p>
              Try signing this idea using signs taught by your teacher or signer. You can practise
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
                Nice work practising. Check the idea: helpful bacteria grow in warm milk and make
                lactic acid, which helps the milk set into curd.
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
              {questions.map((question, questionIndex) => {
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
    </section>
  );
}

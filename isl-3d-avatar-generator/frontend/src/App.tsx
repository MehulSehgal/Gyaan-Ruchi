import LessonExperience from "./components/LessonExperience";

export default function App() {
  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <span aria-hidden="true" className="brand-mark">g</span>
          <div>
            <p className="eyebrow">LEARN VISUALLY · SIGN INCLUSIVELY</p>
            <h1>Gyaan Ruchi</h1>
            <p className="subtitle">
              Class 8 science, made more visual with room for signer-reviewed ISL.
            </p>
          </div>
        </div>
        <div className="header-actions">
          <span className="local-badge"><span aria-hidden="true" />LOCAL-FIRST PROTOTYPE</span>
          <a className="header-lesson-link" href="#lesson-title">
            Jump to lesson <span aria-hidden="true">↘</span>
          </a>
        </div>
      </header>

      <LessonExperience />

      <footer className="app-footer">
        <strong>Dataset credits:</strong>{" "}
        <a
          href="https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded"
          rel="noreferrer"
          target="_blank"
        >
          Indian Sign Language Dictionary (data.gov.in, MIT)
        </a>
        {" · "}
        <a
          href="https://huggingface.co/datasets/kirandevraj/ISL-Fingerspelling"
          rel="noreferrer"
          target="_blank"
        >
          ISL-Fingerspelling (CC BY-NC 4.0)
        </a>
        {" · "}
        <a
          href="https://zenodo.org/records/4010759"
          rel="noreferrer"
          target="_blank"
        >
          INCLUDE (AI4Bharat, CC BY 4.0)
        </a>
        {" · "}
        <a
          href="https://data.mendeley.com/datasets/98mzk82wbb/1"
          rel="noreferrer"
          target="_blank"
        >
          ISLVT v1 (CC BY 4.0)
        </a>
        . Lesson text and motions are prototypes pending Deaf ISL educator review.
      </footer>
    </main>
  );
}

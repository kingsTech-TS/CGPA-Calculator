const Sk = ({ w, h, r, className = "" }: { w?: number | string; h?: number; r?: number; className?: string }) => (
  <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />
);

function CardSkeleton({ rows }: { rows: number }) {
  return (
    <div className="sem-card sk-card">
      <div className="sem-head">
        <Sk w={38} h={30} r={8} />
        <Sk w="40%" h={26} />
        <div className="sk-gpa">
          <Sk w={30} h={10} />
          <Sk w={72} h={30} />
        </div>
      </div>
      <div className="sk-rows">
        {Array.from({ length: rows }, (_, i) => (
          <div className="sk-row" key={i}>
            <Sk w={64} h={14} />
            <Sk w={`${45 - i * 6}%`} h={14} />
            <Sk w={18} h={14} />
            <Sk w={28} h={28} r={99} />
            <Sk w={22} h={14} />
          </div>
        ))}
      </div>
      <div className="sk-form">
        <Sk w="100%" h={44} r={10} />
        <div className="sk-chips">
          {Array.from({ length: 6 }, (_, i) => (
            <Sk key={i} w={40} h={40} r={10} />
          ))}
          <Sk w={130} h={42} r={99} className="push" />
        </div>
      </div>
    </div>
  );
}

/** Mirrors the real layout so content doesn't jump when the gradebook loads. */
export default function GradebookSkeleton() {
  return (
    <div className="app" aria-busy="true" aria-label="Loading your gradebook">
      <header className="topbar">
        <div className="brand">
          <Sk w={48} h={48} r={99} />
          <div className="sk-stack">
            <Sk w={170} h={28} />
            <Sk w={210} h={10} />
          </div>
        </div>
        <div className="top-actions">
          <Sk w={64} h={42} r={99} />
          <Sk w={80} h={42} r={99} />
          <Sk w={110} h={42} r={99} />
          <Sk w={70} h={42} r={99} />
        </div>
      </header>
      <div className="status-strip">
        <Sk w={52} h={20} r={99} />
        <Sk w={300} h={12} />
      </div>
      <main className="layout">
        <div className="semesters">
          <CardSkeleton rows={4} />
          <CardSkeleton rows={2} />
        </div>
        <div className="side">
          <div className="scoreboard sk-dark">
            <Sk w={90} h={10} className="center" />
            <div className="sk-dial" />
            <Sk w={170} h={20} className="center" />
            <div className="sk-stats">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <Sk w={50} h={9} />
                  <Sk w={30} h={20} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

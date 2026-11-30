interface Props {
  title: string;
  description: string;
  stage: string;
}

/**
 * Honest placeholder for sections not yet implemented.
 * Per project spec section 16 ("no fake buttons, no empty functions"),
 * this screen never pretends functionality exists — it states plainly
 * which roadmap stage will deliver it instead of shipping dead UI.
 */
export default function PlannedStage({ title, description, stage }: Props) {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-nova-textDim text-sm mt-1">{description}</p>
      </header>
      <div className="nova-card p-6 border-dashed">
        <p className="text-sm text-nova-textDim">
          Этот раздел запланирован на <span className="text-nova-text">{stage}</span> дорожной
          карты (раздел 17 ТЗ) и ещё не реализован. Здесь не будет неработающих кнопок — функционал
          появится здесь после завершения архитектуры соответствующего модуля в
          <code className="mx-1 text-nova-accentAlt">src-tauri/src/</code>.
        </p>
      </div>
    </div>
  );
}

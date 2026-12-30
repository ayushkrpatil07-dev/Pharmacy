const ModuleCard = ({ module, title, description, status, icon, onClick }) => {
  return (
    <button className={`module-card module-${module}`} type="button" onClick={onClick}>
      <span className="module-icon" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <span>{description}</span>
      {status && <small>{status} <b aria-hidden="true">→</b></small>}
    </button>
  );
};

export default ModuleCard;

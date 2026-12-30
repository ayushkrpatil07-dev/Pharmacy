export const PageHeading = ({ eyebrow, title, description }) => {
  return <div className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>;
};

export const Field = ({ label, name, type = "text", ...props }) => {
  return <label className="field"><span>{label}</span><input name={name} type={type} {...props} /></label>;
};

export const SelectField = ({ label, name, options, ...props }) => {
  return <label className="field"><span>{label}</span><select name={name} {...props}><option value="">Choose…</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
};

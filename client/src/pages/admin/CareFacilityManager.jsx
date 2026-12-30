import { useState } from "react";
import { api } from "../../lib/api.js";
import { Field, PageHeading } from "../../components/common/FormFields.jsx";
import { formatFacilityAddress } from "../public/PublicFacilitiesPage.jsx";

const sampleLabTests = [
  ["Complete Blood Count (CBC)", "350", "Same day"],
  ["Blood Glucose - Fasting", "120", "Same day"],
  ["HbA1c", "450", "Next day"],
  ["Lipid Profile", "650", "Next day"],
  ["Liver Function Test", "750", "Next day"],
  ["Kidney Function Test", "700", "Next day"],
  ["Thyroid Stimulating Hormone (TSH)", "400", "Next day"],
  ["Urine Routine Examination", "180", "Same day"],
  ["Vitamin D", "900", "2 days"],
  ["Dengue NS1 Antigen", "650", "Same day"],
];

const CareFacilityManager = ({ type, facilities, onSubmit, onMutate }) => {
  const isHospital = type === "hospital";
  const label = isHospital ? "hospital" : "laboratory";
  const heading = isHospital ? "Hospitals" : "Laboratories";
  const endpoint = `/api/operations/${isHospital ? "hospitals" : "labs"}`;
  return (
    <section className="page content-width">
      <PageHeading
        eyebrow={`ADMIN · ${heading.toUpperCase()}`}
        title={`Manage ${heading.toLowerCase()}`}
        description={isHospital
          ? "Add hospital address, main doctor details, consultation and follow-up fees, diagnostic services, and room charges."
          : "Add lab locations and the tests, fees, and expected result times shown to visitors."}
      />
      {!isHospital && <div className="notice-panel facility-sample-note"><strong>Example test list</strong><p>The new lab form starts with 10 illustrative test names, fees, and turnaround times. Verify or replace every value with the lab before saving.</p></div>}
      {(!isHospital || !facilities.length) && <CareFacilityForm key={`${type}-new-${facilities.length}`} type={type} endpoint={endpoint} onSubmit={onSubmit} />}
      {isHospital && facilities.length > 0 && (
        <div className="notice-panel facility-sample-note">
          <strong>One active hospital listing</strong>
          <p>Update the existing hospital below. To replace it, remove it from the website first.</p>
        </div>
      )}
      <div className="facility-admin-list">
        <h2>{heading} listed on the website <span>{facilities.length}</span></h2>
        {facilities.map((facility) => (
          <details className="panel facility-admin-card" key={facility._id} open={isHospital}>
            <summary><strong>{facility.name}</strong><span>{facility.city || facility.address}</span></summary>
            <CareFacilityForm type={type} facility={facility} endpoint={`${endpoint}/${facility._id}`} onSubmit={onSubmit} />
            <button className="button button-outline facility-archive" type="button" onClick={() => {
              if (window.confirm(`Remove ${facility.name} from the public ${label} directory?`)) {
                onMutate(() => api(`${endpoint}/${facility._id}`, { method: "DELETE" }), `${heading.slice(0, -1)} removed from the website.`);
              }
            }}>Remove from website</button>
          </details>
        ))}
        {!facilities.length && <div className="empty-state">No {label}s have been added yet.</div>}
      </div>
    </section>
  );
};

const CareFacilityForm = ({ type, facility, endpoint, onSubmit }) => {
  const isHospital = type === "hospital";
  return (
    <form className="panel form-grid facility-form" data-preserve-values={facility ? "true" : undefined} onSubmit={(event) => onSubmit(
      event,
      endpoint,
      facility ? "PUT" : "POST",
      (form) => makeFacilityPayload(form, type),
      `${isHospital ? "Hospital" : "Lab"} details saved.`,
    )}>
      <h2 className="form-title full-field">{facility ? `Update ${facility.name}` : `Add a ${isHospital ? "hospital" : "lab"}`}</h2>
      <h3 className="form-section-heading full-field">{isHospital ? "Hospital details and contact" : "Laboratory details and contact"}</h3>
      <Field label={`${isHospital ? "Hospital" : "Lab"} name`} name="name" defaultValue={facility?.name || ""} minLength="2" maxLength="150" required />
      <Field label="Contact phone" name="phone" type="tel" defaultValue={facility?.phone || ""} maxLength="24" />
      <Field label="Address" name="address" defaultValue={formatFacilityAddress(facility?.address, facility?.city)} maxLength="500" autoComplete="street-address" required />
      {isHospital ? (
        <>
          <h3 className="form-section-heading full-field">Main doctor and consultation fees</h3>
          <Field label="Main doctor name" name="doctorName" defaultValue={facility?.doctorName || ""} maxLength="120" />
          <Field label="Doctor education" name="doctorEducation" defaultValue={facility?.doctorEducation || ""} maxLength="200" placeholder="Education / university" />
          <Field label="Degree / specialization" name="doctorDegree" defaultValue={facility?.doctorDegree || ""} maxLength="120" placeholder="For example: MBBS, MD" />
          <Field label="First consultation fee (₹)" name="firstVisitFee" type="number" min="0" step="0.01" defaultValue={facility?.firstVisitFee ?? ""} />
          <Field label="Follow-up within 30 days (₹)" name="followUpFee" type="number" min="0" step="0.01" defaultValue={facility?.followUpFee ?? ""} />
          <h3 className="form-section-heading full-field">Diagnostic tests and fees</h3>
          <HospitalTestEditor key={facility?._id || "new-hospital"} tests={facility?.diagnostics || []} />
          <h3 className="form-section-heading full-field">Room charges per day (₹)</h3>
          <HospitalRoomEditor key={facility?._id || "new-hospital-rooms"} rooms={initialRoomCharges(facility)} />
        </>
      ) : (
        <>
          <h3 className="form-section-heading full-field">Tests, fees, and result time</h3>
          <LabTestEditor
            key={facility?._id || "new-lab"}
            tests={facility?.tests || sampleLabTests.map(([name, fee, resultTime]) => ({ name, fee, resultTime }))}
          />
        </>
      )}
      <label className="check-field full-field example-check"><input name="isSample" type="checkbox" defaultChecked={facility?.isSample ?? !isHospital} /><span>This listing contains example information. Keep this checked until all details are verified.</span></label>
      <button className="button button-primary full-field" type="submit">{facility ? "Save changes" : `Add ${isHospital ? "hospital" : "lab"}`}</button>
    </form>
  );
};

const HospitalTestEditor = ({ tests: initialTests }) => {
  const [tests, setTests] = useState(initialTests);
  const [draft, setDraft] = useState({ name: "", fee: "", resultTime: "" });
  const [editingIndex, setEditingIndex] = useState(-1);
  const [error, setError] = useState("");
  const testsValue = tests.map(({ name, fee, resultTime }) => `${name} | ${fee} | ${resultTime || ""}`).join("\n");

  const saveTest = () => {
    const name = draft.name.trim();
    const fee = Number(draft.fee);
    const resultTime = draft.resultTime.trim();
    if (name.length < 2 || name.length > 120 || resultTime.length < 1 || resultTime.length > 100 ||
        !Number.isFinite(fee) || fee < 0 || [name, resultTime].some((value) => value.includes("|"))) {
      setError("Enter a test name, non-negative fee, and expected result time. Do not use | in these fields.");
      return;
    }
    if (editingIndex < 0 && tests.length >= 30) {
      setError("A hospital can list up to 30 diagnostic tests.");
      return;
    }
    const test = { name, fee: draft.fee, resultTime };
    setTests((current) => editingIndex < 0
      ? [...current, test]
      : current.map((item, index) => index === editingIndex ? test : item));
    setDraft({ name: "", fee: "", resultTime: "" });
    setEditingIndex(-1);
    setError("");
  };

  const editTest = (index) => {
    const test = tests[index];
    setDraft({ name: test.name, fee: String(test.fee), resultTime: test.resultTime || "" });
    setEditingIndex(index);
    setError("");
  };

  const deleteTest = (index) => {
    setTests((current) => current.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) {
      setEditingIndex(-1);
      setDraft({ name: "", fee: "", resultTime: "" });
    } else if (editingIndex > index) {
      setEditingIndex((current) => current - 1);
    }
  };

  return (
    <div className="lab-test-editor full-field">
      <input type="hidden" name="diagnostics" value={testsValue} readOnly />
      <div className="lab-test-add">
        <Field label="Test name" name="hospitalTestNameInput" value={draft.name} maxLength="120" onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
        <Field label="Fee (₹)" name="hospitalTestFeeInput" type="number" min="0" step="0.01" value={draft.fee} onChange={(event) => setDraft((current) => ({ ...current, fee: event.target.value }))} />
        <Field label="Result available" name="hospitalTestResultTimeInput" value={draft.resultTime} maxLength="100" placeholder="e.g. Same day" onChange={(event) => setDraft((current) => ({ ...current, resultTime: event.target.value }))} />
        <button className="button button-primary" type="button" onClick={saveTest}>{editingIndex < 0 ? "Add test" : "Update test"}</button>
      </div>
      {editingIndex >= 0 && <button className="text-button" type="button" onClick={() => { setEditingIndex(-1); setDraft({ name: "", fee: "", resultTime: "" }); setError(""); }}>Cancel edit</button>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="panel table-panel lab-admin-test-list">
        <div className="panel-heading"><h4>Hospital tests</h4><span>{tests.length} tests</span></div>
        <div className="table-scroll"><table><thead><tr><th>Test name</th><th>Fee</th><th>Result available</th><th>Actions</th></tr></thead><tbody>
          {tests.map((test, index) => <tr key={`${test.name}-${index}`}>
            <td>{test.name}</td><td>₹{Number(test.fee).toLocaleString("en-IN")}</td><td>{test.resultTime || "Not provided"}</td>
            <td><div className="row-actions lab-test-actions"><button className="text-button" type="button" onClick={() => editTest(index)}>Edit</button><button className="text-button" type="button" onClick={() => deleteTest(index)}>Delete</button></div></td>
          </tr>)}
          {!tests.length && <tr><td colSpan="4" className="empty-cell">No diagnostic tests added yet.</td></tr>}
        </tbody></table></div>
      </div>
    </div>
  );
};

const HospitalRoomEditor = ({ rooms: initialRooms }) => {
  const [rooms, setRooms] = useState(initialRooms);
  const [draft, setDraft] = useState({ name: "", fee: "" });
  const [editingIndex, setEditingIndex] = useState(-1);
  const [error, setError] = useState("");
  const roomsValue = rooms.map(({ name, fee }) => `${name} | ${fee}`).join("\n");

  const saveRoom = () => {
    const name = draft.name.trim();
    const fee = Number(draft.fee);
    if (name.length < 2 || name.length > 120 || !Number.isFinite(fee) || fee < 0 || name.includes("|")) {
      setError("Enter a room name and a non-negative daily fee. Do not use | in the room name.");
      return;
    }
    if (editingIndex < 0 && rooms.length >= 30) {
      setError("A hospital can list up to 30 room types.");
      return;
    }
    const room = { name, fee: draft.fee };
    setRooms((current) => editingIndex < 0
      ? [...current, room]
      : current.map((item, index) => index === editingIndex ? room : item));
    setDraft({ name: "", fee: "" });
    setEditingIndex(-1);
    setError("");
  };

  const editRoom = (index) => {
    const room = rooms[index];
    setDraft({ name: room.name, fee: String(room.fee) });
    setEditingIndex(index);
    setError("");
  };

  const deleteRoom = (index) => {
    setRooms((current) => current.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) {
      setEditingIndex(-1);
      setDraft({ name: "", fee: "" });
    } else if (editingIndex > index) {
      setEditingIndex((current) => current - 1);
    }
  };

  return (
    <div className="lab-test-editor full-field">
      <input type="hidden" name="roomCharges" value={roomsValue} readOnly />
      <div className="lab-test-add hospital-room-add">
        <Field label="Room type / name" name="hospitalRoomNameInput" value={draft.name} maxLength="120" onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
        <Field label="Daily fee (₹)" name="hospitalRoomFeeInput" type="number" min="0" step="0.01" value={draft.fee} onChange={(event) => setDraft((current) => ({ ...current, fee: event.target.value }))} />
        <button className="button button-primary" type="button" onClick={saveRoom}>{editingIndex < 0 ? "Add room" : "Update room"}</button>
      </div>
      {editingIndex >= 0 && <button className="text-button" type="button" onClick={() => { setEditingIndex(-1); setDraft({ name: "", fee: "" }); setError(""); }}>Cancel edit</button>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="panel table-panel lab-admin-test-list">
        <div className="panel-heading"><h4>Room charges</h4><span>{rooms.length} room types</span></div>
        <div className="table-scroll"><table><thead><tr><th>Room type / name</th><th>Daily fee</th><th>Actions</th></tr></thead><tbody>
          {rooms.map((room, index) => <tr key={`${room.name}-${index}`}>
            <td>{room.name}</td><td>₹{Number(room.fee).toLocaleString("en-IN")}</td>
            <td><div className="row-actions lab-test-actions"><button className="text-button" type="button" onClick={() => editRoom(index)}>Edit</button><button className="text-button" type="button" onClick={() => deleteRoom(index)}>Delete</button></div></td>
          </tr>)}
          {!rooms.length && <tr><td colSpan="3" className="empty-cell">No room charges added yet.</td></tr>}
        </tbody></table></div>
      </div>
    </div>
  );
};

const initialRoomCharges = (facility) => {
  if (facility?.roomCharges?.length) return facility.roomCharges;
  const legacyLabels = {
    icu: "ICU",
    normalRoom: "Normal room",
    acRoom: "AC room",
    generalWard: "General ward",
  };
  return Object.entries(legacyLabels)
    .filter(([key]) => facility?.roomFees?.[key] !== null && facility?.roomFees?.[key] !== undefined && facility?.roomFees?.[key] !== "")
    .map(([key, name]) => ({ name, fee: facility.roomFees[key] }));
};

const LabTestEditor = ({ tests: initialTests }) => {
  const [tests, setTests] = useState(initialTests);
  const [draft, setDraft] = useState({ name: "", fee: "", resultTime: "" });
  const [editingIndex, setEditingIndex] = useState(-1);
  const [error, setError] = useState("");
  const testsValue = tests.map(({ name, fee, resultTime }) => `${name} | ${fee} | ${resultTime}`).join("\n");

  const saveTest = () => {
    const name = draft.name.trim();
    const resultTime = draft.resultTime.trim();
    const fee = Number(draft.fee);
    if (name.length < 2 || name.length > 120 || resultTime.length < 1 || resultTime.length > 100 ||
        !Number.isFinite(fee) || fee < 0 || [name, resultTime].some((value) => value.includes("|"))) {
      setError("Enter a test name, a non-negative fee, and a result time. Do not use | in these fields.");
      return;
    }
    const test = { name, fee: draft.fee, resultTime };
    setTests((current) => editingIndex < 0
      ? [...current, test]
      : current.map((item, index) => index === editingIndex ? test : item));
    setDraft({ name: "", fee: "", resultTime: "" });
    setEditingIndex(-1);
    setError("");
  };

  const editTest = (index) => {
    const test = tests[index];
    setDraft({ name: test.name, fee: String(test.fee), resultTime: test.resultTime });
    setEditingIndex(index);
    setError("");
  };

  const removeTest = (index) => {
    setTests((current) => current.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) {
      setEditingIndex(-1);
      setDraft({ name: "", fee: "", resultTime: "" });
    } else if (editingIndex > index) {
      setEditingIndex((current) => current - 1);
    }
  };

  return (
    <div className="lab-test-editor full-field">
      <input type="hidden" name="tests" value={testsValue} readOnly />
      <div className="lab-test-add">
        <Field label="Test name" name="testNameInput" value={draft.name} maxLength="120" onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
        <Field label="Fee (₹)" name="testFeeInput" type="number" min="0" step="0.01" value={draft.fee} onChange={(event) => setDraft((current) => ({ ...current, fee: event.target.value }))} />
        <Field label="Result time" name="testResultTimeInput" value={draft.resultTime} maxLength="100" placeholder="e.g. Same day" onChange={(event) => setDraft((current) => ({ ...current, resultTime: event.target.value }))} />
        <button className="button button-primary" type="button" onClick={saveTest}>{editingIndex < 0 ? "Add test" : "Update test"}</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="panel table-panel lab-admin-test-list">
        <div className="panel-heading"><h4>Lab tests</h4><span>{tests.length} tests</span></div>
        <div className="table-scroll"><table><thead><tr><th>Test name</th><th>Fee</th><th>Result time</th><th>Actions</th></tr></thead><tbody>
          {tests.map((test, index) => <tr key={`${test.name}-${index}`}>
            <td>{test.name}</td><td>₹{Number(test.fee).toLocaleString("en-IN")}</td><td>{test.resultTime}</td>
            <td><div className="row-actions lab-test-actions"><button className="text-button" type="button" onClick={() => editTest(index)}>Edit</button><button className="text-button" type="button" onClick={() => removeTest(index)}>Remove</button></div></td>
          </tr>)}
          {!tests.length && <tr><td colSpan="4" className="empty-cell">Add at least one lab test.</td></tr>}
        </tbody></table></div>
      </div>
    </div>
  );
};

const makeFacilityPayload = (form, type) => {
  const payload = {
    name: String(form.get("name") || ""),
    address: String(form.get("address") || ""),
    phone: String(form.get("phone") || ""),
    isSample: form.get("isSample") === "on",
  };
  if (type === "hospital") {
    payload.doctorName = String(form.get("doctorName") || "");
    payload.doctorEducation = String(form.get("doctorEducation") || "");
    payload.doctorDegree = String(form.get("doctorDegree") || "");
    payload.firstVisitFee = String(form.get("firstVisitFee") || "");
    payload.followUpFee = String(form.get("followUpFee") || "");
    payload.diagnostics = parseListLines(form.get("diagnostics"), 3, (parts) => ({ name: parts[0], fee: parts[1], resultTime: parts[2] }));
    payload.roomCharges = parseListLines(form.get("roomCharges"), 2, (parts) => ({ name: parts[0], fee: parts[1] }));
  } else {
    payload.tests = parseListLines(form.get("tests"), 3, (parts) => ({ name: parts[0], fee: parts[1], resultTime: parts[2] }));
  }
  return payload;
};

const parseListLines = (value, expectedParts, makeItem) => {
  return String(value || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length !== expectedParts) return { name: line };
    return makeItem(parts);
  });
};

export default CareFacilityManager;

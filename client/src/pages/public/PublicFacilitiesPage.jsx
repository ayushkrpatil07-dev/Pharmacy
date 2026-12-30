import { PageHeading } from "../../components/common/FormFields.jsx";

export const PublicHospitals = ({ hospitals, onBack }) => {
  return (
    <>
      <FacilitySectionNav label="Hospital page sections" onBack={onBack} items={[
        ["#hospital-list", "Hospitals"],
        ["#doctor-details", "Doctors"],
        ["#diagnostic-services", "Services"],
        ["#room-charges", "Rooms"],
        ["#hospital-list", "Contact"],
      ]} />
      <section className="page content-width facility-directory hospital-directory" id="hospital-list">
        <PageHeading eyebrow="HOSPITAL DIRECTORY" title="Hospitals near you" description="Review the information provided by each facility and contact them directly to confirm services and current fees." />
        <div className="hospital-profile-list">
          {hospitals.map((hospital, index) => <HospitalProfile hospital={hospital} showSectionNavigation={index === 0} key={hospital._id} />)}
        </div>
        {!hospitals.length && <div className="empty-state">No hospitals have been listed yet.</div>}
        <p className="facility-disclaimer">Hospital information and fees are provided by each facility. Contact the hospital to confirm before visiting or making care decisions.</p>
      </section>
    </>
  );
};

export const PublicLabs = ({ labs, onBack }) => {
  return (
    <>
      <FacilitySectionNav label="Laboratory page sections" onBack={onBack} items={[
        ["#lab-list", "Laboratories"],
        ["#lab-tests", "Tests"],
        ["#lab-list", "Prices & results"],
      ]} />
      <section className="page content-width facility-directory lab-directory" id="lab-list">
        <PageHeading eyebrow="LAB DIRECTORY" title="Tests and prices" description="Test fees and result times are listed by each laboratory. Contact the lab to confirm current pricing and preparation requirements." />
        <div className="lab-profile-list">
          {labs.map((lab, index) => (
            <article className="lab-profile panel" id={index === 0 ? "lab-tests" : undefined} key={lab._id}>
              <header className="lab-profile-heading">
                <div className="lab-profile-mark" aria-hidden="true">⌕</div>
                <div className="lab-profile-title">
                  <div className="provider-title-row"><h2>{lab.name}</h2>{lab.isSample}</div>
                  <p>{formatFacilityAddress(lab.address, lab.city)}</p>
                  {lab.phone && <div className="provider-links"><a href={`tel:${lab.phone.replace(/[^\d+]/g, "")}`}>Call {lab.phone}</a></div>}
                </div>
                <span className="test-count">{lab.tests?.length || 0}<small>tests listed</small></span>
              </header>
              <div className="lab-test-list">
                {lab.tests?.map((test, testIndex) => <div className="lab-test-row" key={`${test.name}-${testIndex}`}>
                  <span className="lab-test-icon" aria-hidden="true">✓</span>
                  <div><strong>{test.name}</strong><small>Expected result · {test.resultTime}</small></div>
                  <strong className="lab-test-fee">{formatRupees(test.fee)}</strong>
                </div>)}
                {!lab.tests?.length && <p className="muted">No tests listed.</p>}
              </div>
            </article>
          ))}
        </div>
        {!labs.length && <div className="empty-state">No laboratories have been listed yet.</div>}
        <p className="facility-disclaimer">Test information and fees are provided by each laboratory and may change. Confirm directly with the lab; result times can vary.</p>
      </section>
    </>
  );
};

const FacilitySectionNav = ({ label, items, onBack }) => {
  return (
    <nav className="facility-subnav content-width" aria-label={label}>
      <button type="button" onClick={onBack}>Home</button>
      {items.map(([href, title], index) => <a href={href} key={`${title}-${index}`}>{title}</a>)}
    </nav>
  );
};

const FacilityHero = ({ className, eyebrow, title, highlight, description, action, target, caption, onBack }) => {
  return (
    <section className={`care-hero ${className} content-width`}>
      <div className="care-hero-copy">
        <button className="back-link" type="button" onClick={onBack}>← All services</button>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}<br /><strong>{highlight}</strong></h1>
        <p>{description}</p>
        <a className="button button-primary" href={target}>{action} <span aria-hidden="true">→</span></a>
        <span className="hero-caption">{caption}</span>
      </div>
    </section>
  );
};

export const HospitalIllustration = () => {
  return (
    <div className="hospital-illustration">
      <svg viewBox="0 0 640 430" role="img" aria-label="Illustration of a modern hospital building">
        <defs>
          <linearGradient id="hospital-sky" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#e7f0ff" /><stop offset="1" stopColor="#f7f8fc" /></linearGradient>
          <linearGradient id="hospital-glass" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#9ec7ef" /><stop offset="1" stopColor="#d9ebfa" /></linearGradient>
        </defs>
        <rect width="640" height="430" rx="28" fill="url(#hospital-sky)" />
        <circle cx="520" cy="80" r="43" fill="#fff" opacity=".8" />
        <path d="M0 330 154 210l90 74 115-143 141 120 140-83v252H0Z" fill="#e1eaf5" />
        <path d="M104 383V163h154v220Z" fill="#fff" />
        <path d="M258 383V112h205v271Z" fill="#fdfefe" />
        <path d="M463 383V194h103v189Z" fill="#f4f8fc" />
        <path d="M274 128h174v255H274Z" fill="url(#hospital-glass)" />
        <path d="M284 145h153M284 181h153M284 217h153M284 253h153M284 289h153M284 325h153" stroke="#fff" strokeWidth="7" />
        <path d="M324 125v258M376 125v258M427 125v258" stroke="#fff" strokeWidth="7" />
        <path d="M127 184h27v34h-27zM172 184h27v34h-27zM217 184h27v34h-27zM127 236h27v34h-27zM172 236h27v34h-27zM217 236h27v34h-27zM127 288h27v34h-27zM172 288h27v34h-27zM217 288h27v34h-27z" fill="#bed6eb" />
        <rect x="493" y="219" width="28" height="39" rx="3" fill="#c4d9ed" />
        <rect x="535" y="219" width="18" height="39" rx="3" fill="#c4d9ed" />
        <rect x="333" y="51" width="70" height="58" rx="12" fill="#fff" />
        <path d="M368 64v32M352 80h32" stroke="#3978cf" strokeLinecap="round" strokeWidth="8" />
        <path d="M0 383h640" stroke="#bdcddf" strokeWidth="3" />
        <path d="M37 383c10-44 31-54 53-31 18-25 45-17 54 31m351 0c9-35 31-43 49-22 19-28 43-19 53 22" fill="#b5d1bb" />
        <path d="M0 395h640v35H0Z" fill="#dfe8e1" />
      </svg>
      <div className="illustration-label"><span>✚</span><div><strong>Care, made clear</strong><small>Services · doctors · rooms</small></div></div>
    </div>
  );
};

const HospitalProfile = ({ hospital, showSectionNavigation }) => {
  const roomOptions = hospital.roomCharges?.length
    ? hospital.roomCharges.map(({ name, fee }) => [name, fee])
    : [
      ["ICU", hospital.roomFees?.icu],
      ["Normal room", hospital.roomFees?.normalRoom],
      ["AC room", hospital.roomFees?.acRoom],
      ["General ward", hospital.roomFees?.generalWard],
    ].filter(([, fee]) => fee !== null && fee !== undefined && fee !== "");
  return (
    <article className="hospital-profile">
      <header className="hospital-profile-heading">
        <div className="hospital-profile-mark" aria-hidden="true">✚</div>
        <div>
          <div className="provider-title-row"><h2>{hospital.name}</h2>{hospital.isSample}</div>
          <p>{formatFacilityAddress(hospital.address, hospital.city)}</p>
          {hospital.phone && <div className="provider-links"><a href={`tel:${hospital.phone.replace(/[^\d+]/g, "")}`}>Call {hospital.phone}</a></div>}
        </div>
      </header>
      <div className="hospital-highlights">
        {[
          ["Doctor profile", hospital.doctorName ? "Available" : "Not listed"],
          ["Diagnostic services", `${hospital.diagnostics?.length || 0} listed`],
          ["Room options", `${roomOptions.length} listed`],
        ].map(([label, value]) => <div className="hospital-highlight" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <div className="hospital-details-grid">
        <section className="doctor-profile panel" id={showSectionNavigation ? "doctor-details" : undefined}>
          <div className="doctor-avatar" aria-hidden="true">{hospital.doctorName ? hospital.doctorName.split(/\s+/).filter(Boolean).at(-1)?.[0] : "✚"}</div>
          <div className="doctor-profile-copy">
            <span className="section-kicker">PRIMARY DOCTOR</span>
            <h3>{hospital.doctorName || "Doctor details not provided"}</h3>
            <p>{hospital.doctorDegree || "Specialization not listed"}</p>
            <small>{hospital.doctorEducation || "Education not listed"}</small>
            <div className="consultation-fees">
              <FeeList rows={[
                ["First visit", hospital.firstVisitFee],
                ["Return within 30 days", hospital.followUpFee],
              ]} />
            </div>
          </div>
        </section>
        <section className="panel diagnostic-panel" id={showSectionNavigation ? "diagnostic-services" : undefined}>
          <div className="section-title-row"><div><span className="section-kicker">CARE & DIAGNOSTICS</span><h3>Tests and services</h3></div><span className="soft-icon" aria-hidden="true">⌕</span></div>
          {hospital.diagnostics?.length ? (
            <div className="service-list">
              {hospital.diagnostics.map((item) => <div className="service-row" key={item.name}><span className="service-icon" aria-hidden="true">✚</span><div><strong>{item.name}</strong><small>Result available · {item.resultTime || "Not provided"}</small></div><span>{formatRupees(item.fee)}</span></div>)}
            </div>
          ) : <p className="muted">No diagnostic services listed.</p>}
        </section>
      </div>
      <section className="room-section" id={showSectionNavigation ? "room-charges" : undefined}>
        <div className="section-title-row"><div><span className="section-kicker">ROOM & BED CHARGES</span><h3>Comfortable stay, clear pricing</h3></div><small>Charges per day · confirm inclusions with the hospital</small></div>
        {roomOptions.length ? (
          <div className="room-grid">
            {roomOptions.map(([name, fee]) => <article className="room-card" key={name}>
              <div className="room-illustration" aria-hidden="true"><RoomIllustration /></div>
              <div className="room-card-copy"><span>{name}</span><strong>{formatRupees(fee)}<small> / day</small></strong></div>
            </article>)}
          </div>
        ) : <p className="muted">Room charges have not been listed.</p>}
      </section>
    </article>
  );
};

const RoomIllustration = () => {
  return (
    <svg viewBox="0 0 260 96" aria-hidden="true">
      <rect width="260" height="96" rx="13" fill="transparent" />
      <rect x="21" y="17" width="70" height="52" rx="7" fill="#fff" opacity=".82" />
      <path d="M28 25h56v36H28z" fill="#dce9f5" />
      <path d="M56 25v36M28 43h56" stroke="#fff" strokeWidth="4" />
      <rect x="128" y="29" width="98" height="36" rx="6" fill="#fff" />
      <rect x="140" y="19" width="36" height="19" rx="7" fill="#dce9f5" />
      <path d="M125 64h108M133 64v15M222 64v15" stroke="#52667e" strokeLinecap="round" strokeWidth="5" />
      <path d="M107 77h139" stroke="#b4c3d4" strokeWidth="3" />
    </svg>
  );
};

export const formatFacilityAddress = (address, city) => {
  const streetAddress = typeof address === "string" ? address.trim() : "";
  const cityName = typeof city === "string" ? city.trim() : "";
  return cityName && !streetAddress.toLowerCase().includes(cityName.toLowerCase())
    ? [streetAddress, cityName].filter(Boolean).join(", ")
    : streetAddress || cityName;
};

const FeeList = ({ rows }) => {
  return (
    <dl className="fee-list">
      {rows.map(([label, fee]) => <div key={label}><dt>{label}</dt><dd>{fee === null || fee === undefined || fee === "" ? "Not provided" : formatRupees(fee)}</dd></div>)}
    </dl>
  );
};

const formatRupees = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? `₹${amount.toLocaleString("en-IN")}` : "Not provided";
};

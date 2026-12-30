import { PageHeading } from "../../components/common/FormFields.jsx";

export const PublicHospitals = ({ hospitals, onBack }) => {
  return (
    <>
      <FacilitySectionNav label="Hospital page sections" onBack={onBack} items={[
        ["#hospital-list", "Hospitals"],
        ["#doctor-details", "Doctors"],
        ["#diagnostic-services", "Tests & services"],
        ["#room-charges", "Room charges"],
        ["#hospital-contact", "Contact"],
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
      <FacilitySectionNav label="Laboratory page sections" onBack={onBack} items={[]} />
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
      <header className="hospital-profile-heading" id={showSectionNavigation ? "hospital-contact" : undefined}>
        <div className="hospital-profile-mark" aria-hidden="true">✚</div>
        <div className="hospital-contact-copy">
          <div className="provider-title-row"><h2>{hospital.name}</h2></div>
          <div className="hospital-contact-grid">
            <div className="hospital-contact-item">
              <span>HOSPITAL ADDRESS</span>
              <p>{formatFacilityAddress(hospital.address, hospital.city)}</p>
            </div>
            <div className="hospital-contact-item">
              <span>CONTACT NUMBER</span>
              {hospital.phone
                ? <a href={`tel:${hospital.phone.replace(/[^\d+]/g, "")}`}>{hospital.phone}</a>
                : <p>Not provided</p>}
            </div>
          </div>
        </div>
      </header>
      <section className="doctor-profile panel" id={showSectionNavigation ? "doctor-details" : undefined}>
        <div className="doctor-photo"><DoctorPortrait /></div>
        <div className="doctor-profile-copy">
          <span className="section-kicker">MAIN DOCTOR</span>
          <h3>{hospital.doctorName || "Doctor details not provided"}</h3>
          <div className="doctor-credentials">
            <p>{hospital.doctorDegree || "Specialization not listed"}</p>
            <small>{hospital.doctorEducation || "Education not listed"}</small>
          </div>
          <div className="consultation-fees">
            <span className="section-kicker">CONSULTATION FEES</span>
            <FeeList rows={[
              ["First visit", hospital.firstVisitFee],
              ["Return within 30 days", hospital.followUpFee],
            ]} />
          </div>
        </div>
      </section>
      <section className="diagnostic-panel hospital-services-panel" id={showSectionNavigation ? "diagnostic-services" : undefined}>
        <div className="section-title-row"><div><span className="section-kicker">CARE & DIAGNOSTICS</span><h3>Tests and services</h3></div></div>
        {hospital.diagnostics?.length ? (
          <div className="service-list">
            {hospital.diagnostics.map((item) => <div className="service-row" key={item.name}><span className="service-icon" aria-hidden="true">✚</span><div><strong>{item.name}</strong><small>Result available · {item.resultTime || "Not provided"}</small></div><span>{formatRupees(item.fee)}</span></div>)}
          </div>
        ) : <p className="muted">No diagnostic services listed.</p>}
      </section>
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

const DoctorPortrait = () => {
  return (
    <svg viewBox="0 0 160 190" role="img" aria-label="Illustration of a doctor">
      <rect width="160" height="190" rx="18" fill="#e7f2f0" />
      <circle cx="129" cy="31" r="17" fill="#fff" opacity=".55" />
      <path d="M20 190v-20c0-25 20-44 45-44h30c25 0 45 19 45 44v20Z" fill="#f1f5f8" />
      <path d="M70 108h20v22c-5 6-15 6-20 0Z" fill="#c78368" />
      <ellipse cx="80" cy="73" rx="33" ry="39" fill="#d9a083" />
      <path d="M47 72c-6-29 8-51 33-52 27-1 38 21 34 51l-4 29-10 15-5-32c-12 1-26-5-38-17l-3 49-10-16Z" fill="#373945" />
      <path d="M55 76c0 25 11 43 25 43s25-18 25-43" fill="#e2ad91" />
      <path d="M67 78h1m25 0h1" stroke="#403e43" strokeLinecap="round" strokeWidth="4" />
      <path d="M75 96c4 3 8 3 12 0" fill="none" stroke="#a9655d" strokeLinecap="round" strokeWidth="2" />
      <path d="m48 148 23 22 9-18 9 18 23-22" fill="#fff" stroke="#d8e0e8" strokeWidth="2" />
      <path d="M80 152v31m0-20c-13 0-18-10-18-18v-4" fill="none" stroke="#4c8195" strokeLinecap="round" strokeWidth="3" />
      <circle cx="62" cy="138" r="4" fill="#4c8195" />
      <path d="M107 150v20m0 0c0 8-11 8-11 0s11-8 11 0" fill="none" stroke="#4c8195" strokeLinecap="round" strokeWidth="3" />
    </svg>
  );
};

const RoomIllustration = () => {
  return (
    <svg viewBox="0 0 260 96" aria-hidden="true">
      <rect width="260" height="96" rx="13" fill="#edf4f8" />
      <path d="M0 77h260v19H0z" fill="#dce5eb" />
      <rect x="18" y="13" width="58" height="45" rx="4" fill="#fff" />
      <path d="M23 18h48v35H23z" fill="#cfe4ef" />
      <path d="M47 18v35M23 35h48" stroke="#fff" strokeWidth="3" />
      <path d="M89 72h145" stroke="#596e82" strokeLinecap="round" strokeWidth="5" />
      <path d="M97 55h125c5 0 9 4 9 9v9H94v-9c0-5 1-9 3-9Z" fill="#88b2c2" />
      <rect x="102" y="46" width="42" height="15" rx="6" fill="#fff" />
      <path d="M92 54v26m132-26v26" stroke="#52667e" strokeLinecap="round" strokeWidth="4" />
      <path d="M88 54h8m128 0h8" stroke="#52667e" strokeLinecap="round" strokeWidth="3" />
      <rect x="231" y="46" width="19" height="26" rx="3" fill="#c5d7cf" />
      <path d="M240 46V34m0 9c-8-1-10-7-10-11m10 11c8-1 10-7 10-11" fill="none" stroke="#718f7b" strokeLinecap="round" strokeWidth="3" />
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

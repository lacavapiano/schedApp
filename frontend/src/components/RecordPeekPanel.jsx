import { useEffect, useState } from "react";
import { getClient, getPiano } from "../services/api";

// Preview record details above the appointment editor without navigating away.
export default function RecordPeekPanel({ type, id, onClose }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    (type === "client" ? getClient(id) : getPiano(id))
      .then((data) => { if (active) setRecord(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load record."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, id]);
  const title = type === "client" ? record?.name : [record?.make, record?.model].filter(Boolean).join(" ");
  const primary = (items, key) => items?.find((item) => item.is_primary)?.[key] || items?.[0]?.[key] || "—";
  const address = record?.client_addresses?.find((item) => item.is_primary) || record?.client_addresses?.[0];
  const addressText = address ? [address.address, address.apt, [address.city, address.state, address.zip].filter(Boolean).join(", ")].filter(Boolean).join(" · ") : "—";
  return (
    <div className="record-peek-overlay" onClick={onClose}>
      <section className="record-peek-panel" role="dialog" aria-modal="true" aria-label={type === "client" ? "Client details" : "Piano details"} onClick={(event) => event.stopPropagation()}>
        <header><h2>{type === "client" ? "Client Details" : "Piano Details"}</h2><button type="button" onClick={onClose} aria-label="Close details">×</button></header>
        {loading ? <p>Loading details…</p> : error ? <p role="alert">{error}</p> : !record ? <p>Record not found.</p> : (
          <div className="record-peek-content">
            <h3>{title || (type === "client" ? "Client" : "Piano")}</h3>
            {type === "client" ? <>
              <p><strong>Type:</strong> {record.type || "—"}</p>
              <p><strong>Email:</strong> {primary(record.client_emails, "email")}</p>
              <p><strong>Phone:</strong> {primary(record.client_phones, "phone")}</p>
              <p><strong>Address:</strong> {addressText}</p>
              {record.notes && <p><strong>Notes:</strong> {record.notes}</p>}
              <h4>Pianos ({record.pianos?.length || 0})</h4>
              {(record.pianos || []).map((item) => <p key={item.id}>{[item.make, item.model, item.serial].filter(Boolean).join(" · ") || "Unnamed piano"}{item.location ? " — " + item.location : ""}</p>)}
            </> : <>
              <p><strong>Serial:</strong> {record.serial || "—"}</p>
              <p><strong>Type:</strong> {record.type || "—"}</p>
              <p><strong>Client:</strong> {record.client?.name || "Unassigned"}</p>
              <p><strong>Location:</strong> {record.location || "—"}</p>
              <p><strong>Quiet System:</strong> {record.quiet_system || "—"}</p>
              <p><strong>Climate Control:</strong> {record.climate_control || "—"}</p>
              <p><strong>Tuning Period:</strong> {record.tuning_period ? record.tuning_period + " months" : "—"}</p>
            </>}
          </div>
        )}
      </section>
    </div>
  );
}

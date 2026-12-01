import { useEffect, useState } from "react";
import { getClient, getPiano } from "../services/api";
import AddClientModal from "./AddClientModal";
import PianoForm from "./PianoForm";

// Preview record details above the appointment editor without navigating away.
export default function RecordPeekPanel({ type, id, onClose }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setRecord(null);
    setError("");
    (type === "client" ? getClient(id) : getPiano(id))
      .then((data) => { if (active) setRecord(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load record."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, id]);
  if (loading) {
    return <div className="record-peek-overlay"><section className="record-peek-loading" role="dialog" aria-modal="true"><p>Loading details…</p><button type="button" onClick={onClose}>Close</button></section></div>;
  }
  if (error || !record) {
    return <div className="record-peek-overlay" onClick={onClose}><section className="record-peek-loading" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}><p role={error ? "alert" : undefined}>{error || "Record not found."}</p><button type="button" onClick={onClose}>Close</button></section></div>;
  }

  // Use the same editable forms as the standalone Client Details and Piano
  // Details pages so both views have identical fields and save behavior.
  if (type === "client") {
    return <div className="record-peek-overlay record-peek-overlay--form"><AddClientModal client={record} onClose={onClose} onSaved={onClose} /></div>;
  }
  return <div className="record-peek-overlay record-peek-overlay--form"><PianoForm piano={record} onClose={onClose} onSaved={onClose} /></div>;
}

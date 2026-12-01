import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getClient, getAppointments, getServiceTypes, deleteClient } from "../services/api";
import AddClientModal from "../components/AddClientModal";
import PianoForm from "../components/PianoForm";
import AppointmentModal from "../components/AppointmentModal";
import ClientDiscounts from "../components/ClientDiscounts";
import PageLayout from "../components/PageLayout";
import "../styles/ClientDetail.css";
import "../styles/ActionButtons.css";
import "../styles/RecordDetailLayout.css";

function ClientDetailSection({ title, count, children }) {
  if (count > 3) {
    return <details className="client-detail-section record-detail-section client-detail-collapsible"><summary><h3>{title} <span className="client-detail-count">({count})</span></h3></summary><div className="client-detail-collapsible-content">{children}</div></details>;
  }
  return <section className="client-detail-section record-detail-section"><h3>{title}</h3>{children}</section>;
}

function getServiceName(item) {
  if (typeof item?.service === "string") return item.service.trim();
  return item?.service?.name || item?.service_type?.name ||
    item?.serviceType?.name || item?.service_type_name || "";
}

function isTuningService(item, serviceTypes = []) {
  const serviceName = getServiceName(item).trim().toLocaleLowerCase();
  const serviceTypeId = item?.service_type_id ?? item?.serviceTypeId ??
    item?.service_type?.id ?? item?.serviceType?.id;
  const catalogService = serviceTypes.find((service) =>
    (serviceTypeId != null && String(service.id) === String(serviceTypeId)) ||
    (serviceName && String(service.name || "").trim().toLocaleLowerCase() === serviceName)
  );

  if (catalogService) return catalogService.is_tuning === true;
  return /tuning|tune|concert|pitch\\s*correction|standard\\s+service\\s+visit/i.test(serviceName);
}

function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddPiano, setShowAddPiano] = useState(false);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deletingClient, setDeletingClient] = useState(false);

  async function loadClient() {
    try {
      setLoading(true);
      setError("");

      const data = await getClient(id);

      // Derive each piano's last-tuned date from completed tuning appointments.
      try {
        const [appointments, serviceTypes] = await Promise.all([
          getAppointments(),
          getServiceTypes({ includeInactive: true }),
        ]);
        const lastTunedByPiano = new Map();

        appointments.forEach((appointment) => {
          if (String(appointment.status || "").toLowerCase() !== "completed") return;
          const appointmentDate = new Date(appointment.start_time);
          if (Number.isNaN(appointmentDate.getTime())) return;

          (appointment.appointment_pianos || []).forEach((item) => {
            const pianoId = item.piano_id ?? item.piano?.id;
            if (!pianoId || !isTuningService(item, serviceTypes)) return;
            const previous = lastTunedByPiano.get(String(pianoId));
            if (!previous || appointmentDate > previous) {
              lastTunedByPiano.set(String(pianoId), appointmentDate);
            }
          });
        });

        data.pianos = (data.pianos || []).map((piano) => ({
          ...piano,
          lastTunedAt: lastTunedByPiano.get(String(piano.id)) || null,
        }));
      } catch (appointmentError) {
        console.error("Unable to load tuning history:", appointmentError);
        data.pianos = (data.pianos || []).map((piano) => ({ ...piano, lastTunedAt: null }));
      }

      setClient(data);
    } catch (error) {
      console.error(error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleClientSaved() {
    await loadClient();
    setShowEditModal(false);
  }

  async function handlePianoSaved() {
    setShowAddPiano(false);
    await loadClient();
  }

  async function handleDeleteClient() {
    const confirmed = window.confirm(
      `Delete ${client.name}? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      setDeletingClient(true);
      setDeleteError("");
      await deleteClient(client.id);
      navigate("/clients", { replace: true });
    } catch (deleteRequestError) {
      console.error(deleteRequestError);
      setDeleteError(deleteRequestError.message || "Unable to delete client.");
      setDeletingClient(false);
    }
  }

  useEffect(() => {
    loadClient();
  }, [id]);

  function getPrimaryEmail(emails = []) {
    return (
      emails.find((email) => email.is_primary)?.email ||
      emails[0]?.email ||
      ""
    );
  }

  function getPrimaryPhone(phones = []) {
    return (
      phones.find((phone) => phone.is_primary)?.phone ||
      phones[0]?.phone ||
      ""
    );
  }

  function getPrimaryAddress(addresses = []) {
    return (
      addresses.find((address) => address.is_primary) ||
      addresses[0] ||
      null
    );
  }

  if (loading) {
    return (
      <PageLayout title="Client">
        <div className="client-detail-loading">
          Loading client...
        </div>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout title="Client">
        <div className="client-detail-error">
          <p>{error}</p>

          <button
            className="action-button action-button--secondary"
            onClick={() => navigate("/clients")}
          >
            ← Back to Clients
          </button>
        </div>
      </PageLayout>
    );
  }

  if (!client) {
    return (
      <PageLayout title="Client">
        <div className="client-detail-error">
          <p>Client not found.</p>

          <button
            className="client-detail-button"
            onClick={() => navigate("/clients")}
          >
            ← Back to Clients
          </button>
        </div>
      </PageLayout>
    );
  }

  const primaryEmail = getPrimaryEmail(client.client_emails);
  const primaryPhone = getPrimaryPhone(client.client_phones);
  const primaryAddress = getPrimaryAddress(client.client_addresses);

  return (
    <PageLayout title={client.name}>
      <div className="client-detail-page record-detail-page">
        <div className="client-detail-toolbar record-detail-toolbar">
          <button
            className="action-button action-button--quiet"
            onClick={() => navigate("/clients")}
          >
            ← Back to Clients
          </button>

          <details className="record-actions-menu">
            <summary>Actions <span aria-hidden="true">▾</span></summary>
            <div className="record-actions-menu-panel">
              <button type="button" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); setShowAppointmentModal(true); }}>Schedule Appointment</button>
              <button type="button" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); setShowEditModal(true); }}>Edit Client</button>
              <button type="button" className="record-actions-danger" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); handleDeleteClient(); }} disabled={deletingClient}>{deletingClient ? "Deleting..." : "Delete Client"}</button>
            </div>
          </details>
        </div>

        {deleteError && <p className="action-button-error" role="alert">{deleteError}</p>}

        <div className="client-detail-header record-detail-header">
          <span className="client-type-badge">
            {client.type === "institution" ? "Institution" : "Individual"}
          </span>
        </div>

        <div className="client-detail-grid record-detail-grid">
          <section className="client-detail-section record-detail-section">
            <h3>Contact Information</h3>

            <div className="client-detail-fields">
              <div className="client-detail-field">
                <span className="client-detail-label">Email</span>
                <span>{primaryEmail || "—"}</span>
              </div>

              <div className="client-detail-field">
                <span className="client-detail-label">Phone</span>
                <span>{primaryPhone || "—"}</span>
              </div>
            </div>
          </section>

          <section className="client-detail-section record-detail-section">
            <h3>Address</h3>

            {primaryAddress ? (
              <div className="client-detail-address">
                {primaryAddress.address && (
                  <div>{primaryAddress.address}</div>
                )}

                {primaryAddress.apt && (
                  <div>{primaryAddress.apt}</div>
                )}

                {(primaryAddress.city ||
                  primaryAddress.state ||
                  primaryAddress.zip) && (
                  <div>
                    {primaryAddress.city}
                    {primaryAddress.city &&
                      (primaryAddress.state || primaryAddress.zip) &&
                      ", "}
                    {primaryAddress.state}
                    {primaryAddress.state &&
                      primaryAddress.zip &&
                      " "}
                    {primaryAddress.zip}
                  </div>
                )}
              </div>
            ) : (
              <p className="client-detail-empty">—</p>
            )}
          </section>
        </div>

        {client.client_emails?.length > 1 && (
          <section className="client-detail-section record-detail-section">
            <h3>Email Addresses</h3>

            <div className="client-detail-list">
              {client.client_emails.map((email) => (
                <div
                  className="client-detail-list-item"
                  key={email.id}
                >
                  <span>{email.email}</span>

                  {email.label && (
                    <span className="client-detail-item-label">
                      {email.label}
                    </span>
                  )}

                  {email.is_primary && (
                    <span className="client-detail-primary">
                      Primary
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {client.client_phones?.length > 1 && (
          <section className="client-detail-section record-detail-section">
            <h3>Phone Numbers</h3>

            <div className="client-detail-list">
              {client.client_phones.map((phone) => (
                <div
                  className="client-detail-list-item"
                  key={phone.id}
                >
                  <span>{phone.phone}</span>

                  {phone.label && (
                    <span className="client-detail-item-label">
                      {phone.label}
                    </span>
                  )}

                  {phone.is_primary && (
                    <span className="client-detail-primary">
                      Primary
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {client.client_addresses?.length > 1 && (
          <section className="client-detail-section record-detail-section">
            {client.client_addresses.length > 3 ? (
              <details className="client-detail-collapsible"><summary><h3>Addresses <span className="client-detail-count">({client.client_addresses.length})</span></h3></summary><div className="client-detail-list">
              {client.client_addresses.map((address) => (
                <div
                  className="client-detail-list-item client-detail-address-item"
                  key={address.id}
                >
                  <div>
                    {address.address && (
                      <div>{address.address}</div>
                    )}

                    {address.apt && (
                      <div>{address.apt}</div>
                    )}

                    <div>
                      {address.city}
                      {address.city &&
                        (address.state || address.zip) &&
                        ", "}
                      {address.state}
                      {address.state && address.zip && " "}
                      {address.zip}
                    </div>
                  </div>

                  <div className="client-detail-item-meta">
                    {address.label && (
                      <span className="client-detail-item-label">
                        {address.label}
                      </span>
                    )}

                    {address.is_primary && (
                      <span className="client-detail-primary">
                        Primary
                      </span>
                    )}
                  </div>
                </div>
              ))}
              </div></details>
            ) : (
              <><h3>Addresses</h3><div className="client-detail-list">{client.client_addresses.map((address) => (
                <div className="client-detail-list-item client-detail-address-item" key={address.id}>
                  <div>{address.address && <div>{address.address}</div>}{address.apt && <div>{address.apt}</div>}<div>{address.city}{address.city && (address.state || address.zip) && ", "}{address.state}{address.state && address.zip && " "}{address.zip}</div></div>
                  <div className="client-detail-item-meta">{address.label && <span className="client-detail-item-label">{address.label}</span>}{address.is_primary && <span className="client-detail-primary">Primary</span>}</div>
                </div>
              ))}</div></>
            )}
          </section>
        )}

        <ClientDetailSection title="Contacts" count={client.client_contacts?.length || 0}>

          {client.client_contacts?.length > 0 ? (
            <div className="client-contacts">
              {client.client_contacts.map((contact) => {
                const contactEmail = getPrimaryEmail(
                  contact.contact_emails
                );

                const contactPhone = getPrimaryPhone(
                  contact.contact_phones
                );

                return (
                  <div
                    className="client-contact-card"
                    key={contact.id}
                  >
                    <div className="client-contact-header">
                      <div>
                        <h4>{contact.name}</h4>

                        {contact.relationship && (
                          <span className="client-contact-relationship">
                            {contact.relationship}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="client-contact-info">
                      {contactEmail && (
                        <div>
                          <span className="client-detail-label">
                            Email
                          </span>
                          <span>{contactEmail}</span>
                        </div>
                      )}

                      {contactPhone && (
                        <div>
                          <span className="client-detail-label">
                            Phone
                          </span>
                          <span>{contactPhone}</span>
                        </div>
                      )}
                    </div>

                    {contact.notes && (
                      <div className="client-contact-notes">
                        <span className="client-detail-label">
                          Notes
                        </span>
                        <p>{contact.notes}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="client-detail-empty">
              No contacts associated with this client.
            </p>
          )}
        </ClientDetailSection>

                <section className="client-detail-section record-detail-section">
          <h3>Notes</h3>

          {client.notes ? (
            <p className="client-detail-notes">
              {client.notes}
            </p>
          ) : (
            <p className="client-detail-empty">
              No notes for this client.
            </p>
          )}
        </section>

<section className="client-detail-section record-detail-section">
          <div className="section-header">
            <h2>Pianos</h2>
            <button className="action-button action-button--primary" onClick={() => setShowAddPiano(true)}>Add Piano</button>
          </div>
          {client.pianos?.length > 3 ? (
            <details className="client-detail-collapsible client-pianos-disclosure">
              <summary><span>Show pianos</span><span className="client-detail-count">({client.pianos.length})</span></summary>
              <div className="client-pianos-list">
                {client.pianos.map((piano) => (
                  <div key={piano.id} className="client-piano-row" onClick={() => navigate(`/pianos/${piano.id}`)}>
                    <div className="client-piano-main">
                      <strong>{[piano.make, piano.model].filter(Boolean).join(" ") || "Unknown piano"}</strong>
                      {piano.serial && <span className="client-piano-serial">Serial: {piano.serial}</span>}
                    </div>
                    <div className="client-piano-details">
                      {piano.type && <span>{piano.type}</span>}
                      {piano.location && <span>{piano.location}</span>}
                      <span>Last tuned: {piano.lastTunedAt ? piano.lastTunedAt.toLocaleDateString() : "Not recorded"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ) : client.pianos?.length > 0 ? (
            <div className="client-pianos-list">
              {client.pianos.map((piano) => (
                <div key={piano.id} className="client-piano-row" onClick={() => navigate(`/pianos/${piano.id}`)}>
                  <div className="client-piano-main">
                    <strong>{[piano.make, piano.model].filter(Boolean).join(" ") || "Unknown piano"}</strong>
                    {piano.serial && <span className="client-piano-serial">Serial: {piano.serial}</span>}
                  </div>
                  <div className="client-piano-details">
                    {piano.type && <span>{piano.type}</span>}
                    {piano.location && <span>{piano.location}</span>}
                    <span>Last tuned: {piano.lastTunedAt ? piano.lastTunedAt.toLocaleDateString() : "Not recorded"}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-section">No pianos associated with this client.</p>
          )}
        </section>
        <ClientDiscounts clientId={client.id} />

        {showEditModal && (
          <AddClientModal
            client={client}
            onClose={() => setShowEditModal(false)}
            onSaved={handleClientSaved}
          />
        )}

        {showAppointmentModal && (
          <AppointmentModal
            initialClientId={client.id}
            onClose={() => setShowAppointmentModal(false)}
            onSaved={async () => { setShowAppointmentModal(false); await loadClient(); }}
            onDeleted={async () => { setShowAppointmentModal(false); await loadClient(); }}
          />
        )}

        {showAddPiano && (
          <PianoForm
            clientId={client.id}
            onClose={() => setShowAddPiano(false)}
            onSaved={handlePianoSaved}
          />
        )}
      </div>
    </PageLayout>
  );
}

export default ClientDetail;
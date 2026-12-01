"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "@/lib/auth-client";

interface UserCount {
  orders: number;
  appointments: number;
  reviews: number;
  sessions: number;
}

interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: "CUSTOMER" | "ADMIN";
  phone: string | null;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  createdAt: string;
  updatedAt: string;
  _count: UserCount;
}

interface UserDetail extends AdminUserItem {
  orders: Array<{
    id: string;
    serviceType: string | null;
    status: string;
    totalAmount: number;
    createdAt: string;
  }>;
  appointments: Array<{
    id: string;
    type: string;
    status: string;
    dateTime: string;
    createdAt: string;
  }>;
}

interface UserStats {
  total: number;
  admins: number;
  customers: number;
  verified: number;
}

export default function AdminUsersView() {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [stats, setStats] = useState<UserStats>({ total: 0, admins: 0, customers: 0, verified: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "CUSTOMER" | "ADMIN">("ALL");
  const [verifiedFilter, setVerifiedFilter] = useState<"ALL" | "VERIFIED" | "UNVERIFIED">("ALL");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "CUSTOMER" as "CUSTOMER" | "ADMIN",
    phone: "",
    city: "",
    emailVerified: true,
  });

  // Edit / detail modal
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    role: "CUSTOMER" as "CUSTOMER" | "ADMIN",
    emailVerified: true,
    phone: "",
    street: "",
    postalCode: "",
    city: "",
    country: "België",
    newPassword: "",
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (verifiedFilter !== "ALL") params.set("verified", verifiedFilter);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Fout bij ophalen gebruikers:", err);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, verifiedFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  function showToast(type: "success" | "error", text: string) {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }

  async function openEditModal(user: AdminUserItem) {
    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      phone: user.phone || "",
      street: user.street || "",
      postalCode: user.postalCode || "",
      city: user.city || "",
      country: user.country || "België",
      newPassword: "",
    });
    setSelectedUser({ ...user, orders: [], appointments: [] });
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.user) setSelectedUser(data.user);
      }
    } catch {
      // ignore
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Aanmaken mislukt.");
        return;
      }
      setShowCreate(false);
      setCreateForm({
        name: "",
        email: "",
        password: "",
        role: "CUSTOMER",
        phone: "",
        city: "",
        emailVerified: true,
      });
      showToast("success", `Gebruiker ${data.user.name} aangemaakt.`);
      fetchUsers();
    } catch {
      showToast("error", "Netwerkfout bij aanmaken gebruiker.");
    } finally {
      setCreating(false);
    }
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Bijwerken mislukt.");
        return;
      }
      setSelectedUser(null);
      showToast("success", `Gebruiker ${data.user.name} bijgewerkt.`);
      fetchUsers();
    } catch {
      showToast("error", "Netwerkfout bij bijwerken gebruiker.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRevokeSessions(user: AdminUserItem) {
    if (!confirm(`Alle actieve sessies van ${user.name} intrekken (gebruiker wordt overal uitgelogd)?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revokeSessions: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Sessies intrekken mislukt.");
        return;
      }
      showToast("success", `${data.revokedCount ?? 0} sessie(s) ingetrokken voor ${user.name}.`);
      fetchUsers();
    } catch {
      showToast("error", "Netwerkfout bij intrekken sessies.");
    }
  }

  async function handleDeleteUser(user: AdminUserItem) {
    if (user.id === currentUserId) {
      showToast("error", "U kunt uw eigen account niet verwijderen.");
      return;
    }
    if (
      !confirm(
        `Weet u zeker dat u ${user.name} (${user.email}) wilt verwijderen? Bestaande bestellingen en afspraken blijven bewaard.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Verwijderen mislukt.");
        return;
      }
      if (selectedUser?.id === user.id) setSelectedUser(null);
      showToast("success", `Gebruiker ${user.name} verwijderd.`);
      fetchUsers();
    } catch {
      showToast("error", "Netwerkfout bij verwijderen gebruiker.");
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header & Toast */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "#fff" }}>
            Gebruikersbeheer
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "rgba(255,255,255,0.55)" }}>
            Beheer klantaccounts, beheerdersrollen, verificatiestatus en wachtwoorden.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn--primary"
          onClick={() => setShowCreate(true)}
        >
          + Nieuwe gebruiker
        </button>
      </div>

      {feedback && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: "0.85rem",
            fontWeight: 600,
            background: feedback.type === "success" ? "rgba(16, 185, 129, 0.14)" : "rgba(239, 68, 68, 0.14)",
            border: feedback.type === "success" ? "1px solid rgba(16, 185, 129, 0.4)" : "1px solid rgba(239, 68, 68, 0.4)",
            color: feedback.type === "success" ? "#34d399" : "#f87171",
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <div className="admin-card" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.55)" }}>Totaal gebruikers</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#fff", marginTop: 4 }}>{stats.total}</div>
        </div>
        <div className="admin-card" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.55)" }}>Klanten</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#38bdf8", marginTop: 4 }}>{stats.customers}</div>
        </div>
        <div className="admin-card" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.55)" }}>Beheerders (Admin)</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#a78bfa", marginTop: 4 }}>{stats.admins}</div>
        </div>
        <div className="admin-card" style={{ padding: "14px 16px" }}>
          <div style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.55)" }}>Geverifieerd</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "#34d399", marginTop: 4 }}>{stats.verified}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="admin-card" style={{ padding: 14, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Zoek op naam, e-mail, telefoon of stad..."
          className="admin-input"
          style={{ flex: "1 1 240px", margin: 0 }}
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "ALL" | "CUSTOMER" | "ADMIN")}
          className="admin-select"
          style={{ width: "auto", minWidth: 160 }}
        >
          <option value="ALL">Alle rollen</option>
          <option value="CUSTOMER">Alleen Klanten</option>
          <option value="ADMIN">Alleen Admins</option>
        </select>
        <select
          value={verifiedFilter}
          onChange={(e) => setVerifiedFilter(e.target.value as "ALL" | "VERIFIED" | "UNVERIFIED")}
          className="admin-select"
          style={{ width: "auto", minWidth: 180 }}
        >
          <option value="ALL">Alle verificaties</option>
          <option value="VERIFIED">E-mail geverifieerd</option>
          <option value="UNVERIFIED">Niet geverifieerd</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "rgba(255,255,255,0.55)" }}>
            Gebruikers laden...
          </div>
        ) : users.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "rgba(255,255,255,0.55)" }}>
            Geen gebruikers gevonden.
          </div>
        ) : (
          <table className="admin-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "12px 16px" }}>Gebruiker</th>
                <th style={{ textAlign: "left", padding: "12px 16px" }}>Rol &amp; Status</th>
                <th style={{ textAlign: "left", padding: "12px 16px" }}>Contact</th>
                <th style={{ textAlign: "left", padding: "12px 16px" }}>Activiteit</th>
                <th style={{ textAlign: "left", padding: "12px 16px" }}>Geregistreerd</th>
                <th style={{ textAlign: "right", padding: "12px 16px" }}>Acties</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            background: u.role === "ADMIN" ? "rgba(167, 139, 250, 0.2)" : "rgba(56, 189, 248, 0.16)",
                            color: u.role === "ADMIN" ? "#c4b5fd" : "#38bdf8",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                            fontSize: "0.85rem",
                            flexShrink: 0,
                          }}
                        >
                          {u.name?.[0]?.toUpperCase() || "?"}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: "#fff", fontSize: "0.9rem" }}>
                            {u.name} {isSelf && <span style={{ fontSize: "0.72rem", color: "#38bdf8" }}>(Jij)</span>}
                          </div>
                          <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.55)" }}>{u.email}</div>
                        </div>
                      </div>
                    </td>

                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: u.role === "ADMIN" ? "rgba(167, 139, 250, 0.18)" : "rgba(255,255,255,0.08)",
                            color: u.role === "ADMIN" ? "#c4b5fd" : "rgba(255,255,255,0.8)",
                          }}
                        >
                          {u.role === "ADMIN" ? "ADMIN" : "KLANT"}
                        </span>
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: u.emailVerified ? "rgba(16, 185, 129, 0.16)" : "rgba(245, 158, 11, 0.16)",
                            color: u.emailVerified ? "#34d399" : "#fbbf24",
                          }}
                        >
                          {u.emailVerified ? "Geverifieerd" : "Niet geverifieerd"}
                        </span>
                      </div>
                    </td>

                    <td style={{ padding: "12px 16px", fontSize: "0.82rem", color: "rgba(255,255,255,0.75)" }}>
                      <div>{u.phone || "—"}</div>
                      <div style={{ fontSize: "0.76rem", color: "rgba(255,255,255,0.45)" }}>
                        {u.city || "—"}
                      </div>
                    </td>

                    <td style={{ padding: "12px 16px", fontSize: "0.8rem", color: "rgba(255,255,255,0.7)" }}>
                      <div>{u._count.orders} bestelling(en)</div>
                      <div>{u._count.appointments} afspraak/afspraken</div>
                      <div style={{ fontSize: "0.74rem", color: "rgba(255,255,255,0.45)" }}>
                        {u._count.sessions} actieve sessie(s)
                      </div>
                    </td>

                    <td style={{ padding: "12px 16px", fontSize: "0.8rem", color: "rgba(255,255,255,0.6)" }}>
                      {new Date(u.createdAt).toLocaleDateString("nl-BE")}
                    </td>

                    <td style={{ padding: "12px 16px", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn--outline"
                          style={{ padding: "5px 10px", fontSize: "0.78rem" }}
                          onClick={() => openEditModal(u)}
                        >
                          Bewerken
                        </button>
                        {u._count.sessions > 0 && !isSelf && (
                          <button
                            type="button"
                            className="admin-btn admin-btn--outline"
                            style={{ padding: "5px 10px", fontSize: "0.78rem" }}
                            onClick={() => handleRevokeSessions(u)}
                            title="Alle sessies intrekken"
                          >
                            Uitloggen
                          </button>
                        )}
                        {!isSelf && (
                          <button
                            type="button"
                            className="admin-btn admin-btn--outline"
                            style={{
                              padding: "5px 10px",
                              fontSize: "0.78rem",
                              borderColor: "rgba(239, 68, 68, 0.35)",
                              color: "#f87171",
                            }}
                            onClick={() => handleDeleteUser(u)}
                          >
                            Verwijderen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <div
          className="admin-modal-overlay"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="admin-modal"
            style={{ maxWidth: 520, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 16px", fontSize: "1.1rem", fontWeight: 800, color: "#fff" }}>
              Nieuwe gebruiker aanmaken
            </h3>
            <form onSubmit={handleCreateSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="admin-field">
                <label className="admin-label">Naam *</label>
                <input
                  type="text"
                  required
                  className="admin-input"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="admin-field">
                <label className="admin-label">E-mailadres *</label>
                <input
                  type="email"
                  required
                  className="admin-input"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="admin-field">
                <label className="admin-label">Wachtwoord (min. 8 tekens) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  className="admin-input"
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="admin-field">
                  <label className="admin-label">Rol</label>
                  <select
                    className="admin-select"
                    value={createForm.role}
                    onChange={(e) => setCreateForm((p) => ({ ...p, role: e.target.value as "CUSTOMER" | "ADMIN" }))}
                  >
                    <option value="CUSTOMER">Klant (CUSTOMER)</option>
                    <option value="ADMIN">Beheerder (ADMIN)</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label className="admin-label">Telefoon</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
              </div>
              <div className="admin-field">
                <label className="admin-label">Stad / Gemeente</label>
                <input
                  type="text"
                  className="admin-input"
                  value={createForm.city}
                  onChange={(e) => setCreateForm((p) => ({ ...p, city: e.target.value }))}
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", color: "#fff", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={createForm.emailVerified}
                  onChange={(e) => setCreateForm((p) => ({ ...p, emailVerified: e.target.checked }))}
                />
                E-mail direct als geverifieerd markeren
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <button type="button" className="admin-btn admin-btn--outline" onClick={() => setShowCreate(false)}>
                  Annuleren
                </button>
                <button type="submit" className="admin-btn admin-btn--primary" disabled={creating}>
                  {creating ? "Aanmaken..." : "Gebruiker aanmaken"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Detail Modal */}
      {selectedUser && (
        <div
          className="admin-modal-overlay"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="admin-modal"
            style={{ maxWidth: 660, padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "#fff" }}>
                Gebruiker bewerken: {selectedUser.name}
              </h3>
              <button
                type="button"
                className="admin-btn admin-btn--outline"
                style={{ padding: "4px 10px" }}
                onClick={() => setSelectedUser(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="admin-field">
                  <label className="admin-label">Naam</label>
                  <input
                    type="text"
                    required
                    className="admin-input"
                    value={editForm.name}
                    onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div className="admin-field">
                  <label className="admin-label">E-mailadres</label>
                  <input
                    type="email"
                    required
                    className="admin-input"
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="admin-field">
                  <label className="admin-label">Rol</label>
                  <select
                    className="admin-select"
                    value={editForm.role}
                    disabled={selectedUser.id === currentUserId}
                    onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value as "CUSTOMER" | "ADMIN" }))}
                  >
                    <option value="CUSTOMER">Klant (CUSTOMER)</option>
                    <option value="ADMIN">Beheerder (ADMIN)</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label className="admin-label">Telefoon</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12 }}>
                <div className="admin-field">
                  <label className="admin-label">Straat + nr</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={editForm.street}
                    onChange={(e) => setEditForm((p) => ({ ...p, street: e.target.value }))}
                  />
                </div>
                <div className="admin-field">
                  <label className="admin-label">Postcode</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={editForm.postalCode}
                    onChange={(e) => setEditForm((p) => ({ ...p, postalCode: e.target.value }))}
                  />
                </div>
                <div className="admin-field">
                  <label className="admin-label">Stad</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={editForm.city}
                    onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "end" }}>
                <div className="admin-field">
                  <label className="admin-label">Nieuw wachtwoord (optioneel)</label>
                  <input
                    type="password"
                    minLength={8}
                    placeholder="Laat leeg om ongewijzigd te laten"
                    className="admin-input"
                    value={editForm.newPassword}
                    onChange={(e) => setEditForm((p) => ({ ...p, newPassword: e.target.value }))}
                  />
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", color: "#fff", cursor: "pointer", paddingBottom: 10 }}>
                  <input
                    type="checkbox"
                    checked={editForm.emailVerified}
                    onChange={(e) => setEditForm((p) => ({ ...p, emailVerified: e.target.checked }))}
                  />
                  E-mail geverifieerd
                </label>
              </div>

              {/* Recent activity preview */}
              <div style={{ marginTop: 8, padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "rgba(255,255,255,0.8)", marginBottom: 8 }}>
                  Recente activiteit ({selectedUser._count.orders} bestellingen · {selectedUser._count.appointments} afspraken)
                </div>
                {loadingDetail ? (
                  <div style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)" }}>Details laden...</div>
                ) : selectedUser.orders.length === 0 && selectedUser.appointments.length === 0 ? (
                  <div style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)" }}>Nog geen bestellingen of afspraken.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", color: "rgba(255,255,255,0.7)" }}>
                    {selectedUser.orders.slice(0, 4).map((o) => (
                      <div key={o.id}>
                        📦 Bestelling <strong>#{o.id.slice(-6).toUpperCase()}</strong> ({o.serviceType || "DELIVERY"}) — €{o.totalAmount.toFixed(2)} ({o.status})
                      </div>
                    ))}
                    {selectedUser.appointments.slice(0, 4).map((a) => (
                      <div key={a.id}>
                        📅 Afspraak {a.type} op {new Date(a.dateTime).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" })} — {a.status}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  {selectedUser.id !== currentUserId && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--outline"
                      onClick={() => handleRevokeSessions(selectedUser)}
                    >
                      Sessies intrekken
                    </button>
                  )}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="button" className="admin-btn admin-btn--outline" onClick={() => setSelectedUser(null)}>
                    Annuleren
                  </button>
                  <button type="submit" className="admin-btn admin-btn--primary" disabled={savingEdit}>
                    {savingEdit ? "Opslaan..." : "Wijzigingen opslaan"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { FormEvent, useMemo, useState } from "react";

type FeedbackStatus = "pending" | "approved" | "rejected" | "flagged";
type ReviewStatus = Exclude<FeedbackStatus, "pending">;

type FeedbackItem = {
  id: string;
  area_id: string;
  rating: number;
  comment: string;
  status: FeedbackStatus;
  weight: number;
  review_reason?: string | null;
  created_at: string;
  moderated_at: string | null;
};

type FeedbackSummary = Record<FeedbackStatus, number> & {
  total: number;
};

type FeedbackResponse = {
  feedback: FeedbackItem[];
  summary: FeedbackSummary;
};

const statusOptions: Array<{ label: string; value: FeedbackStatus | "all" }> = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Flagged", value: "flagged" }
];

const sortOptions = [
  { label: "Newest", value: "newest" },
  { label: "Oldest", value: "oldest" },
  { label: "Rating high", value: "rating_high" },
  { label: "Rating low", value: "rating_low" },
  { label: "Area", value: "area" }
];

const emptySummary: FeedbackSummary = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  flagged: 0
};

function buildCsv(items: FeedbackItem[]) {
  const headers = [
    "id",
    "area_id",
    "rating",
    "status",
    "weight",
    "review_reason",
    "comment",
    "created_at",
    "moderated_at"
  ];
  const escapeValue = (value: unknown) =>
    `"${String(value ?? "").replace(/"/g, "\"\"")}"`;

  return [
    headers.join(","),
    ...items.map((item) =>
      [
        item.id,
        item.area_id,
        item.rating,
        item.status,
        item.weight,
        item.review_reason,
        item.comment,
        item.created_at,
        item.moderated_at
      ]
        .map(escapeValue)
        .join(",")
    )
  ].join("\n");
}

export function AdminFeedbackPanel() {
  const [token, setToken] = useState("");
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [summary, setSummary] = useState<FeedbackSummary>(emptySummary);
  const [status, setStatus] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | "all">(
    "all"
  );
  const [areaFilter, setAreaFilter] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [reviewReason, setReviewReason] = useState("");

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds]
  );

  async function loadFeedback(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setStatus("Loading feedback...");

    const params = new URLSearchParams();

    if (statusFilter !== "all") {
      params.set("status", statusFilter);
    }

    if (areaFilter.trim()) {
      params.set("area_id", areaFilter.trim());
    }

    if (query.trim()) {
      params.set("q", query.trim());
    }

    params.set("sort", sort);

    const response = await fetch(`/api/v1/admin/feedback?${params}`, {
      headers: {
        "x-admin-token": token
      }
    });

    if (!response.ok) {
      setStatus("Unable to load feedback. Check the admin token.");
      return;
    }

    const data = (await response.json()) as FeedbackResponse;
    setItems(data.feedback);
    setSummary(data.summary);
    setSelectedIds(new Set());
    setStatus(`Loaded ${data.feedback.length} feedback items.`);
  }

  async function reviewFeedback(ids: string[], nextStatus: ReviewStatus) {
    if (ids.length === 0) {
      setStatus("Select at least one feedback item first.");
      return;
    }

    if (nextStatus === "flagged" && reviewReason.trim().length < 3) {
      setStatus("Flagged feedback needs a short reason.");
      return;
    }

    const response = await fetch("/api/v1/admin/feedback", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token
      },
      body: JSON.stringify({
        ids,
        status: nextStatus,
        review_reason: reviewReason.trim()
      })
    });

    if (!response.ok) {
      setStatus("Review action failed.");
      return;
    }

    const result = (await response.json()) as { updated_count?: number };
    setReviewReason("");
    setStatus(`Updated ${result.updated_count ?? ids.length} feedback items.`);
    await loadFeedback();
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds((current) =>
      current.size === items.length ? new Set() : new Set(items.map((item) => item.id))
    );
  }

  function exportCurrentCsv() {
    if (items.length === 0) {
      setStatus("No feedback to export.");
      return;
    }

    const blob = new Blob([buildCsv(items)], {
      type: "text/csv;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `feedback-review-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${items.length} feedback rows.`);
  }

  return (
    <main className="admin-shell">
      <section className="admin-header">
        <div>
          <h1>Feedback Review</h1>
          <p>
            Review anonymous map feedback before it can affect future score
            recalculation.
          </p>
        </div>
        <form className="admin-token-form" onSubmit={loadFeedback}>
          <label htmlFor="admin-token">Admin token</label>
          <input
            id="admin-token"
            onChange={(event) => setToken(event.target.value)}
            placeholder="dev-admin-token"
            type="password"
            value={token}
          />
          <button type="submit">Load</button>
        </form>
        {status ? <p className="admin-status">{status}</p> : null}
      </section>

      <section className="admin-summary-grid" aria-label="Feedback summary">
        {statusOptions.map((option) => {
          const value =
            option.value === "all" ? summary.total : summary[option.value];

          return (
            <button
              className={statusFilter === option.value ? "is-active" : ""}
              key={option.value}
              onClick={() => setStatusFilter(option.value)}
              type="button"
            >
              <span>{option.label}</span>
              <strong>{value}</strong>
            </button>
          );
        })}
      </section>

      <form className="admin-toolbar" onSubmit={loadFeedback}>
        <label>
          Area
          <input
            onChange={(event) => setAreaFilter(event.target.value)}
            placeholder="dublin-2"
            type="search"
            value={areaFilter}
          />
        </label>
        <label>
          Search
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="comment, status, reason"
            type="search"
            value={query}
          />
        </label>
        <label>
          Sort
          <select onChange={(event) => setSort(event.target.value)} value={sort}>
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Apply</button>
        <button onClick={exportCurrentCsv} type="button">
          Export CSV
        </button>
      </form>

      <section className="admin-bulk-actions">
        <label>
          <input
            checked={items.length > 0 && selectedIds.size === items.length}
            onChange={toggleSelectAll}
            type="checkbox"
          />
          Select all visible
        </label>
        <span>{selectedItems.length} selected</span>
        <input
          onChange={(event) => setReviewReason(event.target.value)}
          placeholder="Review or flag reason"
          type="text"
          value={reviewReason}
        />
        <button
          onClick={() => reviewFeedback([...selectedIds], "approved")}
          type="button"
        >
          Approve selected
        </button>
        <button
          onClick={() => reviewFeedback([...selectedIds], "rejected")}
          type="button"
        >
          Reject selected
        </button>
        <button
          onClick={() => reviewFeedback([...selectedIds], "flagged")}
          type="button"
        >
          Flag selected
        </button>
      </section>

      <section className="feedback-review-list">
        {items.length === 0 ? (
          <p className="empty-admin-state">No feedback matches the current filters.</p>
        ) : null}
        {items.map((item) => (
          <article className="feedback-review-item" key={item.id}>
            <header>
              <label className="feedback-select">
                <input
                  checked={selectedIds.has(item.id)}
                  onChange={() => toggleSelected(item.id)}
                  type="checkbox"
                />
                <span>{item.area_id}</span>
              </label>
              <span className={`status-pill status-${item.status}`}>
                {item.status}
              </span>
            </header>
            <p className="feedback-review-time">
              {new Date(item.created_at).toLocaleString()}
              {item.moderated_at
                ? ` | reviewed ${new Date(item.moderated_at).toLocaleString()}`
                : ""}
            </p>
            <p className="feedback-review-comment">
              {item.comment || "No comment"}
            </p>
            {item.review_reason ? (
              <p className="feedback-review-reason">
                Reason: {item.review_reason}
              </p>
            ) : null}
            <dl>
              <div>
                <dt>Rating</dt>
                <dd>{item.rating}</dd>
              </div>
              <div>
                <dt>Weight</dt>
                <dd>{item.weight}</dd>
              </div>
              <div>
                <dt>ID</dt>
                <dd>{item.id.slice(0, 8)}</dd>
              </div>
            </dl>
            <footer>
              <button onClick={() => reviewFeedback([item.id], "approved")}>
                Approve
              </button>
              <button onClick={() => reviewFeedback([item.id], "rejected")}>
                Reject
              </button>
              <button onClick={() => reviewFeedback([item.id], "flagged")}>
                Flag
              </button>
            </footer>
          </article>
        ))}
      </section>
    </main>
  );
}

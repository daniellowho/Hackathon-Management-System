const Store = (() => {
  const KEYS = {
    events: "ep_events",
    regs: "ep_regs",
    feedback: "ep_feedback"
  };

  function load(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function seedIfEmpty() {
    const events = load(KEYS.events, []);
    if (events.length) return;

    const seeded = [
      { event_id: 1, name: "AI Bootcamp", description: "Intro to AI + hands-on mini projects.",
        event_date: "2026-03-20", event_time: "10:00", venue: "Auditorium A", speaker: "Dr. Mehta",
        category: "AI", capacity: 80 },
      { event_id: 2, name: "Cultural Fest Talk", description: "Student leadership and event culture.",
        event_date: "2026-03-22", event_time: "14:00", venue: "Hall 2", speaker: "Alumni Panel",
        category: "Cultural", capacity: 150 },
      { event_id: 3, name: "Web Dev Workshop", description: "HTML/CSS/JS + deployment basics.",
        event_date: "2026-03-25", event_time: "11:00", venue: "Lab 3", speaker: "Ms. Rivera",
        category: "Technical", capacity: 60 },
      { event_id: 4, name: "Hackathon 24H", description: "Team hackathon with prizes.",
        event_date: "2026-03-30", event_time: "09:00", venue: "Innovation Center", speaker: "Tech Club",
        category: "Technical", capacity: 200 }
    ];

    save(KEYS.events, seeded);
    save(KEYS.regs, []);
    save(KEYS.feedback, []);
  }

  function getEvents() { return load(KEYS.events, []); }
  function getRegistrations() { return load(KEYS.regs, []); }
  function getFeedback() { return load(KEYS.feedback, []); }

  function addRegistration(reg) {
    const regs = getRegistrations();

    const exists = regs.some(r => r.event_id === reg.event_id && r.roll_number === reg.roll_number);
    if (exists) throw new Error("You are already registered for this event.");

    regs.push(reg);
    save(KEYS.regs, regs);
  }

  function addFeedback(fb) {
    const regs = getRegistrations();

    const registered = regs.some(r => r.event_id === fb.event_id && r.roll_number === fb.roll_number);
    if (!registered) throw new Error("You must be registered for this event to submit feedback.");

    const feedback = getFeedback();
    const exists = feedback.some(x => x.event_id === fb.event_id && x.roll_number === fb.roll_number);
    if (exists) throw new Error("Feedback already submitted for this event.");

    feedback.push(fb);
    save(KEYS.feedback, feedback);
  }

  return {
    seedIfEmpty,
    getEvents,
    getRegistrations,
    getFeedback,
    addRegistration,
    addFeedback
  };
})();

const UI = (() => {
  function qs(key) {
    return new URLSearchParams(location.search).get(key);
  }

  function esc(s) {
    return String(s).replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function renderEventCard(e) {
    return `
      <article class="card event-card" data-id="${e.event_id}">
        <h3>${esc(e.name)}</h3>
        <p class="muted">${esc(e.description)}</p>
        <p><b>Date:</b> ${esc(e.event_date)} <b>Time:</b> ${esc(e.event_time)}</p>
        <p><b>Venue:</b> ${esc(e.venue)}</p>
        <p class="muted"><b>Category:</b> ${esc(e.category)} | <b>Capacity:</b> ${esc(e.capacity)}</p>
      </article>
    `;
  }

  function loadIndex() {
    const grid = document.getElementById("eventsGrid");
    const categoryEl = document.getElementById("category");

    function render() {
      const events = Store.getEvents();
      const cat = categoryEl.value;
      const filtered = (cat === "ALL") ? events : events.filter(e => e.category === cat);

      grid.innerHTML = filtered.map(renderEventCard).join("");
      grid.querySelectorAll(".event-card").forEach(card => {
        card.addEventListener("click", () => {
          const id = card.getAttribute("data-id");
          location.href = `event.html?event_id=${encodeURIComponent(id)}`;
        });
      });
    }

    categoryEl.addEventListener("change", render);
    render();
  }

  function loadEventDetails() {
    const eventId = Number(qs("event_id"));
    const wrap = document.getElementById("eventDetails");

    const e = Store.getEvents().find(x => x.event_id === eventId);
    if (!e) {
      wrap.innerHTML = `<p class="error">Event not found.</p>`;
      return;
    }

    wrap.innerHTML = `
      <h2>${esc(e.name)}</h2>
      <p>${esc(e.description)}</p>
      <p><b>Date:</b> ${esc(e.event_date)} <b>Time:</b> ${esc(e.event_time)}</p>
      <p><b>Venue:</b> ${esc(e.venue)}</p>
      <p><b>Speaker:</b> ${esc(e.speaker || "—")}</p>
      <p><b>Category:</b> ${esc(e.category)}</p>
      <p><b>Capacity:</b> ${esc(e.capacity)}</p>
      <button class="btn" id="goRegister">Register</button>
    `;

    document.getElementById("goRegister").addEventListener("click", () => {
      location.href = `register.html?event_id=${encodeURIComponent(e.event_id)}`;
    });
  }

  function initRegistrationForm() {
    const qsEventId = qs("event_id");
    if (qsEventId) document.getElementById("event_id").value = qsEventId;

    const form = document.getElementById("regForm");
    const err = document.getElementById("regError");
    const conf = document.getElementById("regConfirmation");

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      err.textContent = "";

      const payload = {
        event_id: Number(document.getElementById("event_id").value),
        name: document.getElementById("name").value.trim(),
        roll_number: document.getElementById("roll_number").value.trim(),
        email: document.getElementById("email").value.trim(),
        department: document.getElementById("department").value.trim(),
        registration_time: new Date().toISOString(),
        status: "CONFIRMED"
      };

      if (!payload.event_id || !payload.name || !payload.roll_number || !payload.email || !payload.department) {
        err.textContent = "All fields are required.";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        err.textContent = "Please enter a valid email address.";
        return;
      }

      const event = Store.getEvents().find(e => e.event_id === payload.event_id);
      if (!event) {
        err.textContent = "Event ID not found.";
        return;
      }

      const regsForEvent = Store.getRegistrations().filter(r => r.event_id === payload.event_id);
      if (regsForEvent.length >= event.capacity) {
        err.textContent = "Event is full (capacity reached).";
        return;
      }

      try {
        Store.addRegistration(payload);

        form.classList.add("hidden");
        conf.classList.remove("hidden");
        conf.innerHTML = `
          <h2>Registration Confirmed</h2>
          <p><b>${esc(payload.name)}</b> (${esc(payload.roll_number)}) registered for <b>${esc(event.name)}</b>.</p>
          <p class="muted">Saved locally for demo; equivalent SQL constraints are in database.sql.</p>
          <a class="btn" href="index.html">Back to Events</a>
        `;
      } catch (e) {
        err.textContent = e.message;
      }
    });
  }

  function initFeedbackForm() {
    const form = document.getElementById("fbForm");
    const err = document.getElementById("fbError");
    const ok = document.getElementById("fbSuccess");

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      err.textContent = "";
      ok.textContent = "";

      const ratingEl = form.querySelector("input[name='rating']:checked");
      const wouldEl = form.querySelector("input[name='would']:checked");

      const payload = {
        event_id: Number(document.getElementById("fb_event_id").value),
        roll_number: document.getElementById("fb_roll_number").value.trim(),
        rating: ratingEl ? Number(ratingEl.value) : 0,
        comments: document.getElementById("comments").value.trim(),
        would_recommend: wouldEl ? Number(wouldEl.value) : null,
        feedback_time: new Date().toISOString()
      };

      if (!payload.event_id || !payload.roll_number) {
        err.textContent = "Event ID and Roll Number are required.";
        return;
      }
      if (!payload.rating) {
        err.textContent = "Rating is required.";
        return;
      }
      if (payload.comments.length > 500) {
        err.textContent = "Comments must be 500 characters or less.";
        return;
      }
      if (payload.would_recommend !== 0 && payload.would_recommend !== 1) {
        err.textContent = "Please select recommendation (Yes/No).";
        return;
      }

      try {
        Store.addFeedback(payload);
        ok.textContent = "Feedback submitted successfully (saved locally for demo).";
        form.reset();
      } catch (e) {
        err.textContent = e.message;
      }
    });
  }

  function loadAdminDashboard() {
    const regChart = document.getElementById("regChart");
    const ratingWrap = document.getElementById("ratingTableWrap");
    const highlights = document.getElementById("highlights");

    const events = Store.getEvents();
    const regs = Store.getRegistrations();
    const fbs = Store.getFeedback();

    const regCounts = events.map(e => ({
      event: e,
      count: regs.filter(r => r.event_id === e.event_id).length
    }));

    const maxCount = Math.max(1, ...regCounts.map(x => x.count));
    regChart.innerHTML = regCounts.map(({ event, count }) => {
      const pct = Math.round((count / maxCount) * 100);
      return `<div class="bar" style="--h:${pct}%" title="${esc(event.name)}: ${count} regs"><span>E${event.event_id}</span></div>`;
    }).join("");

    const ratingRows = events.map(e => {
      const forEvent = fbs.filter(x => x.event_id === e.event_id);
      const avg = forEvent.length ? (forEvent.reduce((s, x) => s + x.rating, 0) / forEvent.length) : null;
      return { event: e, avg, count: forEvent.length };
    });

    ratingWrap.innerHTML = `
      <table>
        <thead>
          <tr><th>Event</th><th>Avg Rating</th><th>#Feedback</th></tr>
        </thead>
        <tbody>
          ${ratingRows.map(r => `
            <tr>
              <td>${esc(r.event.name)}</td>
              <td>${r.avg == null ? "—" : r.avg.toFixed(2)}</td>
              <td>${r.count}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;

    const highestReg = [...regCounts].sort((a,b) => b.count - a.count)[0];
    const highestRated = [...ratingRows].filter(x => x.avg != null).sort((a,b) => b.avg - a.avg)[0];

    highlights.innerHTML = `
      <p><b>Highest registrations:</b> ${highestReg ? esc(highestReg.event.name) : "—"} (${highestReg ? highestReg.count : 0})</p>
      <p><b>Highest rating:</b> ${highestRated ? esc(highestRated.event.name) : "—"} (${highestRated ? highestRated.avg.toFixed(2) : "—"})</p>
      <p class="muted">Analytics computed in JS for demo; equivalent SQL queries are in database.sql.</p>
    `;
  }

  return { loadIndex, loadEventDetails, initRegistrationForm, initFeedbackForm, loadAdminDashboard };
})();

Store.seedIfEmpty();
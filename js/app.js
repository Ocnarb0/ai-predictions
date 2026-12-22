(function () {
  "use strict";

  var BUCKETS = [
    "All",
    "Forecasters & Papers",
    "Lab Leaders",
    "Skeptics",
    "Benchmarks & Crowds",
    "Creators & Commentators"
  ];
  var CAMPS = BUCKETS.slice(1);
  var STATUSES = ["All", "Hit", "Partial", "Miss", "Pending"];
  var TRACKS = ["All", "Capability", "Deployment", "Societal Impact"];
  var TRACK_VALUES = TRACKS.slice(1);
  var SPECIFICITIES = ["All", "Exact", "Directional", "Scenario"];
  var SOURCE_TIERS = ["All", "Primary", "Secondary"];
  var YEARS = ["All", "2025", "2026", "2027", "2028+"];
  var STATUS_KEY = {
    Hit: "hit",
    Partial: "partial",
    Miss: "miss",
    Pending: "pending"
  };
  var SPECIFICITY_KEY = {
    Exact: "exact",
    Directional: "directional",
    Scenario: "scenario"
  };
  var SOURCE_TIER_KEY = {
    Primary: "primary",
    Secondary: "secondary"
  };
  var SPECIFICITY_LABEL = {
    exact: "Exact",
    directional: "Directional",
    scenario: "Scenario"
  };
  var TIMING_LABEL = {
    "on-time": "On-time",
    early: "Early",
    late: "Late",
    missed: "Missed",
    pending: "Pending"
  };
  var SOURCE_TIER_LABEL = {
    primary: "Primary source",
    secondary: "Secondary source"
  };

  var state = {
    data: null,
    predictorsById: {},
    query: "",
    bucket: "All",
    status: "All",
    track: "All",
    specificity: "All",
    sourceTier: "All",
    category: "all",
    year: "All",
    predictorId: "all",
    sort: "resolved",
    view: "cards"
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    try {
      var parsed = new URL(url, window.location.href);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
    } catch (err) {
      return "";
    }
    return "";
  }

  function formatUpdated(iso) {
    if (!iso) return "Unknown date";
    var parts = String(iso).split("-");
    if (parts.length !== 3) return iso;
    var months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    var month = months[Number(parts[1]) - 1] || parts[1];
    return month + " " + Number(parts[2]) + ", " + parts[0];
  }

  function statusLabel(status) {
    if (!status) return "";
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  function yearBucket(targetYear) {
    if (targetYear >= 2028) return "2028+";
    return String(targetYear);
  }

  function formatPct(value) {
    if (value == null) return "—";
    return (Math.round(value * 1000) / 10) + "%";
  }

  function countsFor(predictions) {
    var counts = {
      hit: 0,
      partial: 0,
      miss: 0,
      pending: 0,
      total: predictions.length,
      exact: 0,
      directional: 0,
      scenario: 0,
      onTime: 0,
      early: 0,
      late: 0,
      missed: 0,
      primary: 0,
      secondary: 0
    };
    predictions.forEach(function (item) {
      if (counts[item.status] != null) counts[item.status] += 1;
      if (item.specificity === "exact") counts.exact += 1;
      if (item.specificity === "directional") counts.directional += 1;
      if (item.specificity === "scenario") counts.scenario += 1;
      if (item.sourceTier === "primary") counts.primary += 1;
      if (item.sourceTier === "secondary") counts.secondary += 1;
      if (item.status !== "pending") {
        if (item.timingStatus === "on-time") counts.onTime += 1;
        if (item.timingStatus === "early") counts.early += 1;
        if (item.timingStatus === "late") counts.late += 1;
        if (item.timingStatus === "missed") counts.missed += 1;
      }
    });
    counts.resolved = counts.hit + counts.partial + counts.miss;
    counts.pending2027 = predictions.filter(function (item) {
      return item.status === "pending" && item.targetYear >= 2027;
    }).length;
    counts.accuracy = counts.resolved
      ? (counts.hit + 0.5 * counts.partial) / counts.resolved
      : null;
    counts.timingAccuracy = counts.resolved
      ? (counts.onTime + counts.early) / counts.resolved
      : null;
    return counts;
  }

  function predictorStats(predictorId) {
    return countsFor(state.data.predictions.filter(function (item) {
      return item.predictorId === predictorId;
    }));
  }

  function campTrackStats(camp, track) {
    return countsFor(state.data.predictions.filter(function (item) {
      var predictor = state.predictorsById[item.predictorId] || {};
      return predictor.bucket === camp && item.track === track;
    }));
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("ai-predictions-theme", theme);
    } catch (err) {
      /* ignore quota / private mode */
    }
    var toggle = $("theme-toggle");
    if (toggle) {
      toggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      );
    }
  }

  function initTheme() {
    var current = document.documentElement.getAttribute("data-theme") || "light";
    setTheme(current);
    $("theme-toggle").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next);
    });
  }

  function showError(message) {
    var box = $("load-error");
    box.hidden = false;
    $("load-error-detail").textContent = message;
    $("updated-badge").textContent = "Dataset unavailable";
  }

  function renderPills(container, values, active, onPick) {
    container.innerHTML = values.map(function (value) {
      var pressed = value === active ? "true" : "false";
      var activeClass = value === active ? " is-active" : "";
      return (
        '<button type="button" class="filter-btn' + activeClass + '" data-value="' +
        escapeHtml(value) + '" aria-pressed="' + pressed + '">' +
        escapeHtml(value) + "</button>"
      );
    }).join("");
    container.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        onPick(button.getAttribute("data-value"));
      });
    });
  }

  function fillSelect(select, options, includeAllLabel) {
    var html = '<option value="all">' + escapeHtml(includeAllLabel) + "</option>";
    html += options.map(function (option) {
      return '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.label) + "</option>";
    }).join("");
    select.innerHTML = html;
  }

  function accuracyTone(accuracy) {
    if (accuracy == null) return "tone-none";
    if (accuracy >= 0.7) return "tone-high";
    if (accuracy >= 0.4) return "tone-mid";
    return "tone-low";
  }

  function renderKpis() {
    var data = state.data;
    var counts = countsFor(data.predictions);
    var primaryPct = data.predictions.length
      ? Math.round((counts.primary / data.predictions.length) * 100)
      : 0;
    $("kpi-predictors").textContent = String(data.predictors.length);
    $("kpi-total").textContent = String(data.predictions.length);
    $("kpi-resolved").textContent = String(counts.resolved);
    $("kpi-pending").textContent = String(counts.pending2027);
    $("kpi-primary").textContent = counts.primary + " / " + data.predictions.length;
    $("kpi-primary-note").textContent = primaryPct + "% of claims cite original material";
    $("kpi-split").textContent =
      counts.hit + " Hit · " + counts.partial + " Partial · " + counts.miss + " Miss";

    var resolved = counts.resolved || 1;
    $("kpi-stack").innerHTML =
      '<span class="stack-hit" style="width:' + ((counts.hit / resolved) * 100) + '%"></span>' +
      '<span class="stack-partial" style="width:' + ((counts.partial / resolved) * 100) + '%"></span>' +
      '<span class="stack-miss" style="width:' + ((counts.miss / resolved) * 100) + '%"></span>';
    $("kpi-stack").setAttribute(
      "aria-label",
      "Resolved calls: " + counts.hit + " hit, " + counts.partial + " partial, " + counts.miss + " miss"
    );

    var updated = formatUpdated(data.lastUpdated);
    $("updated-badge").textContent = "Last updated " + updated;
    $("ledger-count-badge").textContent =
      data.predictors.length + " predictors · " + data.predictions.length + " predictions";
    $("primary-source-badge").textContent =
      counts.primary + "/" + data.predictions.length + " primary-sourced · " + primaryPct + "%";
    $("footer-updated").textContent = data.lastUpdated;
    $("methodology-note").textContent = data.methodology;
  }

  function sortedPredictors() {
    var list = state.data.predictors.slice();
    list.sort(function (a, b) {
      var sa = predictorStats(a.id);
      var sb = predictorStats(b.id);
      if (state.sort === "name") {
        return a.name.localeCompare(b.name);
      }
      if (state.sort === "hitRate") {
        var aa = sa.accuracy == null ? -1 : sa.accuracy;
        var bb = sb.accuracy == null ? -1 : sb.accuracy;
        if (bb !== aa) return bb - aa;
        return sb.resolved - sa.resolved || a.name.localeCompare(b.name);
      }
      if (state.sort === "timing") {
        var ta = sa.timingAccuracy == null ? -1 : sa.timingAccuracy;
        var tb = sb.timingAccuracy == null ? -1 : sb.timingAccuracy;
        if (tb !== ta) return tb - ta;
        return sb.resolved - sa.resolved || a.name.localeCompare(b.name);
      }
      if (state.sort === "pending2027") {
        if (sb.pending2027 !== sa.pending2027) return sb.pending2027 - sa.pending2027;
        return a.name.localeCompare(b.name);
      }
      if (sb.resolved !== sa.resolved) return sb.resolved - sa.resolved;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function specificityBreakdown(stats) {
    return "Exact " + stats.exact + " / Dir " + stats.directional + " / Scen " + stats.scenario;
  }

  function renderLeaderboard() {
    var grid = $("predictor-grid");
    grid.innerHTML = sortedPredictors().map(function (predictor) {
      var stats = predictorStats(predictor.id);
      var source = safeUrl(predictor.primaryUrl);
      var accuracyHtml;
      var timingHtml;
      if (stats.resolved === 0) {
        accuracyHtml =
          '<p class="unresolved-note">No resolved calls yet — ' +
          stats.pending +
          " pending prediction" +
          (stats.pending === 1 ? "" : "s") +
          " still open.</p>";
        timingHtml =
          '<div class="metric-pair">' +
            '<p>Timing accuracy <strong>—</strong></p>' +
            '<p class="spec-breakdown">' + escapeHtml(specificityBreakdown(stats)) + "</p>" +
          "</div>";
      } else {
        var pct = Math.round(stats.accuracy * 1000) / 10;
        var timingPct = formatPct(stats.timingAccuracy);
        accuracyHtml =
          '<div class="accuracy-block">' +
          "<p>Outcome accuracy <strong>" + pct + "%</strong> · " +
          stats.resolved + " resolved</p>" +
          '<div class="accuracy-bar" role="img" aria-label="Outcome accuracy ' + pct + '%">' +
          '<span style="width:' + pct + '%"></span></div></div>';
        timingHtml =
          '<div class="metric-pair">' +
            "<p>Timing accuracy <strong>" + escapeHtml(timingPct) + "</strong> · " +
            (stats.onTime + stats.early) + " on-time or early</p>" +
            '<p class="spec-breakdown">' + escapeHtml(specificityBreakdown(stats)) + "</p>" +
          "</div>";
      }

      return (
        '<article class="predictor-card" data-predictor-id="' + escapeHtml(predictor.id) + '">' +
          '<div class="predictor-top">' +
            "<div>" +
              "<h3>" + escapeHtml(predictor.name) + "</h3>" +
              '<p class="role">' + escapeHtml(predictor.role) + "</p>" +
            "</div>" +
            '<span class="bucket-badge">' + escapeHtml(predictor.bucket) + "</span>" +
          "</div>" +
          '<div class="tag-row"><span class="stance-tag">' + escapeHtml(predictor.stance) + "</span></div>" +
          '<p class="bio">' + escapeHtml(predictor.bio) + "</p>" +
          '<div class="count-row">' +
            '<div class="count-chip"><strong>' + stats.hit + "</strong><span>Hit</span></div>" +
            '<div class="count-chip"><strong>' + stats.partial + "</strong><span>Partial</span></div>" +
            '<div class="count-chip"><strong>' + stats.miss + "</strong><span>Miss</span></div>" +
            '<div class="count-chip"><strong>' + stats.pending + "</strong><span>Pending</span></div>" +
          "</div>" +
          accuracyHtml +
          timingHtml +
          '<div class="predictor-actions">' +
            (source
              ? '<a href="' + escapeHtml(source) + '" target="_blank" rel="noopener noreferrer">Primary source</a>'
              : "<span></span>") +
            '<button type="button" class="ghost-btn" data-filter-predictor="' +
            escapeHtml(predictor.id) +
            '">View predictions</button>' +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-filter-predictor]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.predictorId = button.getAttribute("data-filter-predictor");
        $("predictor-filter").value = state.predictorId;
        renderExplorer();
        $("explorer").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function matrixCellHtml(camp, track, stats) {
    var tone = accuracyTone(stats.accuracy);
    var accuracyLabel = stats.resolved ? formatPct(stats.accuracy) : "—";
    var resolvedLabel = stats.resolved + " resolved";
    var pendingLabel = stats.pending + " pending";
    return (
      '<button type="button" class="matrix-cell ' + tone + '" data-camp="' +
      escapeHtml(camp) + '" data-track="' + escapeHtml(track) +
      '" aria-label="' + escapeHtml(camp + ", " + track + ": " + accuracyLabel +
        ", " + resolvedLabel + ", " + pendingLabel) + '">' +
        '<strong class="matrix-acc">' + escapeHtml(accuracyLabel) + "</strong>" +
        '<span class="matrix-resolved">' + escapeHtml(resolvedLabel) + "</span>" +
        '<span class="matrix-pending">' + escapeHtml(pendingLabel) + "</span>" +
      "</button>"
    );
  }

  function renderCampMatrix() {
    var wrap = $("camp-track-matrix");
    var tableHead = TRACK_VALUES.map(function (track) {
      return "<th scope=\"col\">" + escapeHtml(track) + "</th>";
    }).join("");
    var tableRows = CAMPS.map(function (camp) {
      var cells = TRACK_VALUES.map(function (track) {
        return "<td>" + matrixCellHtml(camp, track, campTrackStats(camp, track)) + "</td>";
      }).join("");
      return '<tr><th scope="row">' + escapeHtml(camp) + "</th>" + cells + "</tr>";
    }).join("");

    var stacked = CAMPS.map(function (camp) {
      var cells = TRACK_VALUES.map(function (track) {
        return (
          '<div class="camp-stack-row">' +
            '<p class="camp-stack-track">' + escapeHtml(track) + "</p>" +
            matrixCellHtml(camp, track, campTrackStats(camp, track)) +
          "</div>"
        );
      }).join("");
      return (
        '<article class="camp-stack-card">' +
          "<h3>" + escapeHtml(camp) + "</h3>" +
          cells +
        "</article>"
      );
    }).join("");

    wrap.innerHTML =
      '<div class="matrix-scroll">' +
        '<table class="camp-matrix">' +
          "<thead><tr><th scope=\"col\">Camp</th>" + tableHead + "</tr></thead>" +
          "<tbody>" + tableRows + "</tbody>" +
        "</table>" +
      "</div>" +
      '<div class="camp-stack">' + stacked + "</div>";

    wrap.querySelectorAll(".matrix-cell").forEach(function (button) {
      button.addEventListener("click", function () {
        applyCampTrackFilter(
          button.getAttribute("data-camp"),
          button.getAttribute("data-track")
        );
      });
    });
  }

  function applyCampTrackFilter(camp, track) {
    state.query = "";
    state.bucket = camp;
    state.status = "All";
    state.track = track;
    state.specificity = "All";
    state.sourceTier = "All";
    state.category = "all";
    state.year = "All";
    state.predictorId = "all";
    $("search-input").value = "";
    renderExplorer();
    $("explorer").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function matchesFilters(prediction) {
    var predictor = state.predictorsById[prediction.predictorId] || {};
    if (state.bucket !== "All" && predictor.bucket !== state.bucket) return false;
    if (state.status !== "All" && prediction.status !== STATUS_KEY[state.status]) return false;
    if (state.track !== "All" && prediction.track !== state.track) return false;
    if (state.specificity !== "All" && prediction.specificity !== SPECIFICITY_KEY[state.specificity]) return false;
    if (state.sourceTier !== "All" && prediction.sourceTier !== SOURCE_TIER_KEY[state.sourceTier]) return false;
    if (state.category !== "all" && prediction.category !== state.category) return false;
    if (state.year !== "All" && yearBucket(prediction.targetYear) !== state.year) return false;
    if (state.predictorId !== "all" && prediction.predictorId !== state.predictorId) return false;

    var q = state.query.trim().toLowerCase();
    if (!q) return true;
    var haystack = [
      prediction.claim,
      prediction.verdictNote,
      prediction.category,
      prediction.sourceTitle,
      prediction.track,
      prediction.specificity,
      prediction.timingStatus,
      prediction.sourceTier,
      predictor.name,
      predictor.role
    ].join(" ").toLowerCase();
    return haystack.indexOf(q) !== -1;
  }

  function microBadge(className, label) {
    if (!label) return "";
    return '<span class="micro-badge ' + className + '">' + escapeHtml(label) + "</span>";
  }

  function predictionCard(prediction) {
    var predictor = state.predictorsById[prediction.predictorId] || {};
    var source = safeUrl(prediction.sourceUrl);
    var evidence = prediction.verdictSourceUrl ? safeUrl(prediction.verdictSourceUrl) : "";
    var status = prediction.status;
    var timingBadge = "";
    if (status !== "pending" && prediction.timingStatus && prediction.timingStatus !== "pending") {
      timingBadge = microBadge(
        "timing-" + prediction.timingStatus,
        TIMING_LABEL[prediction.timingStatus] || prediction.timingStatus
      );
    }

    return (
      '<article class="prediction-card" data-prediction-id="' + escapeHtml(prediction.id) +
        '" data-track="' + escapeHtml(prediction.track || "") +
        '" data-specificity="' + escapeHtml(prediction.specificity || "") +
        '" data-source-tier="' + escapeHtml(prediction.sourceTier || "") + '">' +
        '<div class="prediction-head">' +
          "<div>" +
            '<p class="predictor-chip">' + escapeHtml(predictor.name || prediction.predictorId) + "</p>" +
            '<p class="role">' + escapeHtml(predictor.role || "") + "</p>" +
          "</div>" +
          '<span class="status-pill status-' + escapeHtml(status) + '">' +
            escapeHtml(statusLabel(status)) +
          "</span>" +
        "</div>" +
        '<p class="claim">' + escapeHtml(prediction.claim) + "</p>" +
        '<div class="card-meta">' +
          '<span class="year-chip">Made ' + escapeHtml(prediction.dateMade) +
            " → Target " + escapeHtml(prediction.targetDate) + "</span>" +
          '<span class="category-tag">' + escapeHtml(prediction.category) + "</span>" +
          (predictor.bucket
            ? '<span class="bucket-badge">' + escapeHtml(predictor.bucket) + "</span>"
            : "") +
          microBadge("track-badge", prediction.track) +
          microBadge("spec-badge spec-" + (prediction.specificity || ""), SPECIFICITY_LABEL[prediction.specificity] || prediction.specificity) +
          timingBadge +
        "</div>" +
        (prediction.verdictNote
          ? '<p class="verdict-box"><strong>December 2026 verdict</strong>' +
            escapeHtml(prediction.verdictNote) +
            "</p>"
          : "") +
        '<div class="card-links">' +
          microBadge(
            "source-tier source-" + (prediction.sourceTier || ""),
            SOURCE_TIER_LABEL[prediction.sourceTier] || prediction.sourceTier
          ) +
          (source
            ? '<a href="' + escapeHtml(source) + '" target="_blank" rel="noopener noreferrer">Source: ' +
              escapeHtml(prediction.sourceTitle) + "</a>"
            : "") +
          (evidence
            ? '<a href="' + escapeHtml(evidence) + '" target="_blank" rel="noopener noreferrer">Verdict evidence</a>'
            : "") +
        "</div>" +
      "</article>"
    );
  }

  function renderExplorer() {
    renderPills($("bucket-pills"), BUCKETS, state.bucket, function (value) {
      state.bucket = value;
      renderExplorer();
    });
    renderPills($("status-pills"), STATUSES, state.status, function (value) {
      state.status = value;
      renderExplorer();
    });
    renderPills($("track-pills"), TRACKS, state.track, function (value) {
      state.track = value;
      renderExplorer();
    });
    renderPills($("specificity-pills"), SPECIFICITIES, state.specificity, function (value) {
      state.specificity = value;
      renderExplorer();
    });
    renderPills($("source-tier-pills"), SOURCE_TIERS, state.sourceTier, function (value) {
      state.sourceTier = value;
      renderExplorer();
    });
    renderPills($("year-pills"), YEARS, state.year, function (value) {
      state.year = value;
      renderExplorer();
    });

    $("category-filter").value = state.category;
    $("predictor-filter").value = state.predictorId;

    var filtered = state.data.predictions.filter(matchesFilters);
    $("live-count").textContent =
      "Showing " + filtered.length + " of " + state.data.predictions.length + " predictions";

    var cardsView = $("cards-view");
    var timelineView = $("timeline-view");
    var empty = $("empty-state");
    empty.hidden = filtered.length !== 0;

    document.querySelectorAll(".view-btn").forEach(function (button) {
      var active = button.getAttribute("data-view") === state.view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (state.view === "cards") {
      cardsView.hidden = false;
      timelineView.hidden = true;
      cardsView.innerHTML = filtered.map(predictionCard).join("");
      timelineView.innerHTML = "";
    } else {
      cardsView.hidden = true;
      timelineView.hidden = false;
      cardsView.innerHTML = "";
      var groups = { "2025": [], "2026": [], "2027": [], "2028+": [] };
      filtered.forEach(function (prediction) {
        groups[yearBucket(prediction.targetYear)].push(prediction);
      });
      timelineView.innerHTML = ["2025", "2026", "2027", "2028+"].map(function (year) {
        var items = groups[year];
        if (!items.length) return "";
        return (
          '<section class="timeline-group" data-year-group="' + year + '">' +
            "<h3>" + year + " <span>" + items.length + " prediction" +
            (items.length === 1 ? "" : "s") + "</span></h3>" +
            '<div class="cards-view">' + items.map(predictionCard).join("") + "</div>" +
          "</section>"
        );
      }).join("");
    }
  }

  function resetFilters() {
    state.query = "";
    state.bucket = "All";
    state.status = "All";
    state.track = "All";
    state.specificity = "All";
    state.sourceTier = "All";
    state.category = "all";
    state.year = "All";
    state.predictorId = "all";
    $("search-input").value = "";
    renderExplorer();
  }

  function bindControls() {
    $("search-input").addEventListener("input", function (event) {
      state.query = event.target.value;
      renderExplorer();
    });
    $("category-filter").addEventListener("change", function (event) {
      state.category = event.target.value;
      renderExplorer();
    });
    $("predictor-filter").addEventListener("change", function (event) {
      state.predictorId = event.target.value;
      renderExplorer();
    });
    $("predictor-sort").addEventListener("change", function (event) {
      state.sort = event.target.value;
      renderLeaderboard();
    });
    $("clear-filters").addEventListener("click", resetFilters);
    document.querySelectorAll(".view-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        state.view = button.getAttribute("data-view");
        renderExplorer();
      });
    });
  }

  function populateFilters() {
    var categories = [];
    state.data.predictions.forEach(function (prediction) {
      if (categories.indexOf(prediction.category) === -1) categories.push(prediction.category);
    });
    categories.sort();
    fillSelect(
      $("category-filter"),
      categories.map(function (category) {
        return { value: category, label: category };
      }),
      "All categories"
    );
    fillSelect(
      $("predictor-filter"),
      state.data.predictors
        .slice()
        .sort(function (a, b) { return a.name.localeCompare(b.name); })
        .map(function (predictor) {
          return { value: predictor.id, label: predictor.name };
        }),
      "All predictors"
    );
  }

  function boot(data) {
    if (!data || !Array.isArray(data.predictors) || !Array.isArray(data.predictions)) {
      throw new Error("predictions.json is missing predictors or predictions.");
    }
    state.data = data;
    state.predictorsById = {};
    data.predictors.forEach(function (predictor) {
      state.predictorsById[predictor.id] = predictor;
    });
    populateFilters();
    renderKpis();
    renderLeaderboard();
    renderCampMatrix();
    renderExplorer();
  }

  function load() {
    fetch("./data/predictions.json")
      .then(function (response) {
        if (!response.ok) {
          throw new Error("Could not load data/predictions.json (HTTP " + response.status + ").");
        }
        return response.json();
      })
      .then(boot)
      .catch(function (error) {
        showError(error && error.message ? error.message : "The prediction ledger failed to load.");
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    bindControls();
    load();
  });
})();

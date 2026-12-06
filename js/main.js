/* ==========================================================================
   Araria Public School — Interactive Site Scripts
   ========================================================================== */

(function () {
  "use strict";

  const INST_ID = "1712";

  // 1. Dynamic Copyright Year
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // 2. Mobile Navigation & Dropdowns
  const navToggle = document.querySelector("[data-nav-toggle]");
  const primaryNav = document.querySelector("[data-primary-nav]");

  if (navToggle && primaryNav) {
    const closeMobileMenu = () => {
      primaryNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      primaryNav.querySelectorAll(".nav-item.open").forEach((item) => {
        item.classList.remove("open");
      });
    };

    navToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = primaryNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
      if (!open) {
        primaryNav.querySelectorAll(".nav-item.open").forEach((item) => {
          item.classList.remove("open");
        });
      }
    });

    const closeIfOutside = (e) => {
      if (
        primaryNav.classList.contains("open") &&
        !primaryNav.contains(e.target) &&
        !navToggle.contains(e.target)
      ) {
        closeMobileMenu();
      }
    };

    document.addEventListener("click", closeIfOutside);
    document.addEventListener("touchstart", closeIfOutside, { passive: true });

    window.addEventListener(
      "scroll",
      () => {
        if (primaryNav.classList.contains("open")) {
          closeMobileMenu();
        }
      },
      { passive: true }
    );

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && primaryNav.classList.contains("open")) {
        closeMobileMenu();
      }
    });

    primaryNav.querySelectorAll("a:not(.dropdown-toggle)").forEach((link) => {
      link.addEventListener("click", () => {
        if (window.innerWidth <= 960) {
          closeMobileMenu();
        }
      });
    });
  }

  document.querySelectorAll(".nav-item > .dropdown-toggle").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      if (window.innerWidth <= 960) {
        e.preventDefault();
        trigger.parentElement.classList.toggle("open");
      }
    });
  });

  // 3. Hero Slider
  const slides = Array.from(document.querySelectorAll(".hero-slide"));
  const dots = Array.from(document.querySelectorAll(".hero-dot"));
  if (slides.length > 1) {
    let idx = 0;
    let timer = null;

    const showSlide = (nextIdx) => {
      idx = (nextIdx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("active", i === idx));
      dots.forEach((d, i) => d.classList.toggle("active", i === idx));
    };

    const startTimer = () => {
      stopTimer();
      timer = window.setInterval(() => showSlide(idx + 1), 5500);
    };

    const stopTimer = () => {
      if (timer) window.clearInterval(timer);
    };

    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => {
        showSlide(i);
        startTimer();
      });
    });

    const hero = document.querySelector(".hero");
    if (hero) {
      hero.addEventListener("mouseenter", stopTimer);
      hero.addEventListener("mouseleave", startTimer);
    }

    startTimer();
  }

  // 4. Tabs (About, Academics, Disclosure)
  document.querySelectorAll("[data-tabs]").forEach((tabsRoot) => {
    const buttons = tabsRoot.querySelectorAll("[data-tab-target]");
    const panels = tabsRoot.querySelectorAll("[data-tab-panel]");

    const activate = (targetId) => {
      buttons.forEach((btn) =>
        btn.classList.toggle("active", btn.dataset.tabTarget === targetId)
      );
      panels.forEach((panel) =>
        panel.classList.toggle("active", panel.dataset.tabPanel === targetId)
      );
    };

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => activate(btn.dataset.tabTarget));
    });

    if (window.location.hash) {
      const hashTarget = window.location.hash.replace("#", "");
      if (tabsRoot.querySelector(`[data-tab-panel="${CSS.escape(hashTarget)}"]`)) {
        activate(hashTarget);
      }
    }
  });

  // 5. JSONP Helper for Parentsalarm APIs (No jQuery needed)
  function fetchJsonp(url, callbackParam) {
    return new Promise((resolve, reject) => {
      const cbName = "__apsJsonp_" + Math.random().toString(36).slice(2);
      const script = document.createElement("script");
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error("Request timed out"));
      }, 6500);

      function cleanup() {
        window.clearTimeout(timeout);
        delete window[cbName];
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[cbName] = (payload) => {
        cleanup();
        try {
          const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };

      const sep = url.includes("?") ? "&" : "?";
      script.src = `${url}${sep}${callbackParam || "callback"}=${cbName}`;
      script.onerror = () => {
        cleanup();
        reject(new Error("Network error"));
      };
      document.body.appendChild(script);
    });
  }

  // 6. Live Notice Board Loader (with curated fallback)
  const noticeContainer = document.getElementById("live-notice-list");
  if (noticeContainer) {
    const fallbackNotices = [
      {
        date: "Admissions Open",
        title: "Admission Enquiry Open for Nursery to Class IX & XI",
        meta: "CBSE (+2 Level) • Prospectus & Registration Forms available at the School Office and online."
      },
      {
        date: "Board Results",
        title: "Consistent CBSE Board Performance (2022–2025)",
        meta: "95% pass rate in Class X (2025) & 96% in 2024. Full results available under Mandatory Public Disclosure."
      },
      {
        date: "Academic Session",
        title: "Two-Semester Academic Calendar (April – March)",
        meta: "Term I: April to September • Term II: October to March. Minimum 75% attendance mandatory."
      },
      {
        date: "School Timings",
        title: "Summer & Winter Campus Schedule",
        meta: "Summer: 07:30 AM – 01:30 PM • Winter: 09:00 AM – 03:00 PM. Visitor hours: 10:00 AM – 01:00 PM."
      }
    ];

    const renderNotices = (items) => {
      noticeContainer.innerHTML = items
        .map(
          (item) => `
          <div class="notice-item">
            <span class="notice-date">${item.date}</span>
            <span class="notice-title">${item.title}</span>
            <div class="notice-meta">${item.meta}</div>
          </div>`
        )
        .join("");
    };

    fetchJsonp(
      `https://www.parentsalarm.com/Service/NoticeBoardLst?instids=${INST_ID}`,
      "callback"
    )
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const liveItems = data.map((n) => {
            const d = n.AddedTime ? new Date(n.AddedTime) : null;
            const dateStr =
              d && !isNaN(d.getTime())
                ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                : "Notice";
            return {
              date: dateStr,
              title: n.NoticeTitle || "School Notice",
              meta: n.InstName || "Araria Public School"
            };
          });
          renderNotices(liveItems);
        } else {
          renderNotices(fallbackNotices);
        }
      })
      .catch(() => renderNotices(fallbackNotices));
  }

  // 7. Transfer Certificate Search
  const tcForm = document.getElementById("tc-search-form");
  if (tcForm) {
    const tcInput = document.getElementById("tc-adm-no");
    const tcStatus = document.getElementById("tc-status");
    const tcTableWrap = document.getElementById("tc-results-wrap");
    const tcBody = document.getElementById("tc-results-body");

    tcForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const admNo = (tcInput.value || "").trim();
      if (!admNo) {
        tcStatus.className = "alert alert-error show";
        tcStatus.textContent = "Please enter a valid Admission Number.";
        tcTableWrap.style.display = "none";
        return;
      }

      tcStatus.className = "alert show";
      tcStatus.style.background = "#e0f2fe";
      tcStatus.style.color = "#075985";
      tcStatus.textContent = "Searching Transfer Certificate records...";
      tcTableWrap.style.display = "none";

      fetchJsonp(
        `https://www.parentsalarm.com/Service/TcDtlSearchLst?Amdno=${encodeURIComponent(
          admNo
        )}&instid=${INST_ID}`,
        "callback"
      )
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            tcStatus.className = "alert";
            tcBody.innerHTML = data
              .map(
                (row) => `
                <tr>
                  <td>${row.AdmNo || admNo}</td>
                  <td>${row.StudName || "—"}</td>
                  <td>
                    <a class="btn btn-sm btn-navy" target="_blank" rel="noopener"
                       href="https://www.parentsalarm.com/${row.FilePathDtl || ""}">
                      Download TC PDF
                    </a>
                  </td>
                </tr>`
              )
              .join("");
            tcTableWrap.style.display = "block";
          } else {
            tcStatus.className = "alert alert-error show";
            tcStatus.textContent =
              "No Transfer Certificate record found for Admission No. " + admNo + ".";
          }
        })
        .catch(() => {
          tcStatus.className = "alert alert-error show";
          tcStatus.textContent =
            "Unable to reach the online TC server right now. Please contact the school office at +91 9431205924 / 9128944401.";
        });
    });
  }

  // 8. Admission Enquiry Form
  const admForm = document.getElementById("admission-enquiry-form");
  if (admForm) {
    const admAlert = document.getElementById("admission-alert");
    admForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(admForm);
      const mobile = (data.get("MobileNo") || "").trim();

      if (!/^\d{10}$/.test(mobile)) {
        admAlert.className = "alert alert-error show";
        admAlert.textContent = "Please enter a valid 10-digit mobile number.";
        return;
      }

      const payload = new URLSearchParams({
        StudentName: data.get("StudentName") || "",
        FatherName: data.get("FatherName") || "",
        MotherName: data.get("MotherName") || "",
        AddressLine1: data.get("AddressLine1") || "",
        MobileNo: mobile,
        DateOfBirth: data.get("DateOfBirth") || "",
        LastSchoolStudied: data.get("LastSchoolStudied") || "",
        ClassOptedForAdm: data.get("ClassOptedForAdm") || "",
        Remarks: data.get("Board") || "CBSE",
        BatchId: data.get("BatchId") || "2026-2027",
        Gender: data.get("Gender") || "1",
        EmailId: data.get("EmailId") || "",
        InstId: INST_ID,
        AddedBy: "4390",
        State: "5",
        City: "479"
      });

      fetch("https://www.parentsalarm.com/Service/SaveWebEnquiryDetails", {
        method: "POST",
        mode: "no-cors",
        body: payload
      }).catch(() => {});

      const studentName = data.get("StudentName");
      const gradeSelect = admForm.querySelector('[name="ClassOptedForAdm"]');
      const gradeLabel = gradeSelect ? gradeSelect.options[gradeSelect.selectedIndex].text : "";

      admAlert.className = "alert alert-success show";
      admAlert.innerHTML = `<strong>Enquiry Recorded!</strong> Thank you for your enquiry for <strong>${studentName}</strong> (Class ${gradeLabel}). Our admissions desk will contact you on <strong>${mobile}</strong>, or you may call <strong>+91 9431205924 / 9128944401</strong>.`;
      admForm.reset();
    });
  }

  // 9. Contact Form
  const contactForm = document.getElementById("contact-form");
  if (contactForm) {
    const contactAlert = document.getElementById("contact-alert");
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(contactForm);
      const name = (fd.get("name") || "").trim();
      const phone = (fd.get("phone") || "").trim();
      contactAlert.className = "alert alert-success show";
      contactAlert.innerHTML = `<strong>Thank you, ${name || "Parent/Visitor"}!</strong> Your message has been prepared. For immediate assistance, please call <strong>+91 9431205924 / 9128944401</strong> or email <a href="mailto:aps_principal@yahoo.com"><strong>aps_principal@yahoo.com</strong></a>.`;
      contactForm.reset();
    });
  }

  // 10. Gallery Category Filter & Lightbox
  const filterButtons = document.querySelectorAll("[data-gallery-filter]");
  const galleryItems = Array.from(document.querySelectorAll("[data-gallery-item]"));

  if (filterButtons.length && galleryItems.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.galleryFilter;
        filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
        galleryItems.forEach((item) => {
          const match = cat === "all" || item.dataset.category === cat;
          item.style.display = match ? "" : "none";
        });
      });
    });
  }

  const lightbox = document.getElementById("gallery-lightbox");
  if (lightbox) {
    const lbImg = document.getElementById("lightbox-img");
    const lbCaption = document.getElementById("lightbox-caption");
    const lbClose = document.getElementById("lightbox-close");
    const lbPrev = document.getElementById("lightbox-prev");
    const lbNext = document.getElementById("lightbox-next");
    let currentVisible = [];
    let currentIndex = 0;

    const openAt = (card) => {
      currentVisible = galleryItems.filter((item) => item.style.display !== "none");
      currentIndex = Math.max(0, currentVisible.indexOf(card));
      updateLightbox();
      lightbox.classList.add("open");
      document.body.style.overflow = "hidden";
    };

    const updateLightbox = () => {
      const card = currentVisible[currentIndex];
      if (!card) return;
      const img = card.querySelector("img");
      const title = card.querySelector(".gallery-title");
      lbImg.src = img.src;
      lbImg.alt = img.alt || "";
      lbCaption.textContent = title ? title.textContent : img.alt || "";
    };

    const closeLightbox = () => {
      lightbox.classList.remove("open");
      document.body.style.overflow = "";
    };

    galleryItems.forEach((card) => {
      card.addEventListener("click", () => openAt(card));
    });

    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => {
      currentIndex = (currentIndex - 1 + currentVisible.length) % currentVisible.length;
      updateLightbox();
    });
    lbNext.addEventListener("click", () => {
      currentIndex = (currentIndex + 1) % currentVisible.length;
      updateLightbox();
    });
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") lbPrev.click();
      if (e.key === "ArrowRight") lbNext.click();
    });
  }

  // 11. Back to Top Button
  const backTop = document.querySelector("[data-back-top]");
  if (backTop) {
    window.addEventListener("scroll", () => {
      backTop.classList.toggle("visible", window.scrollY > 360);
    });
    backTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
})();

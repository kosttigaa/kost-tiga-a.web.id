(() => {
  document.querySelectorAll(".photo-carousel").forEach((carousel) => {
    const track = carousel.querySelector(".carousel-track");
    const slides = carousel.querySelectorAll(".carousel-slide");
    const prevBtn = carousel.querySelector(".carousel-prev");
    const nextBtn = carousel.querySelector(".carousel-next");
    const counterCur = carousel.querySelector(".carousel-current");
    const dots = carousel.querySelectorAll(".carousel-dot");
    if (!track || slides.length <= 1) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let currentIndex = 0;

    function updateState(index) {
      if (index < 0 || index >= slides.length) return;
      currentIndex = index;
      if (counterCur) counterCur.textContent = currentIndex + 1;
      dots.forEach((dot, i) => {
        const active = i === currentIndex;
        dot.classList.toggle("is-active", active);
        if (active) {
          dot.setAttribute("aria-current", "true");
        } else {
          dot.removeAttribute("aria-current");
        }
      });
      const badge = carousel.querySelector(".photo-disclaimer");
      if (badge && slides[currentIndex]) {
        const text = slides[currentIndex].dataset.badge;
        if (text) {
          badge.textContent = text;
          badge.classList.toggle("photo-disclaimer--real", text === "Foto asli");
        }
      }
    }

    function scrollToIndex(index) {
      const target = slides[index];
      if (!target) return;
      track.scrollTo({
        left: target.offsetLeft,
        behavior: reducedMotion ? "auto" : "smooth"
      });
      updateState(index);
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const next = (currentIndex - 1 + slides.length) % slides.length;
        scrollToIndex(next);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const next = (currentIndex + 1) % slides.length;
        scrollToIndex(next);
      });
    }

    dots.forEach((dot, i) => {
      dot.addEventListener("click", (e) => {
        e.preventDefault();
        scrollToIndex(i);
      });
    });

    let scrollTimer = null;
    track.addEventListener("scroll", () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const slideWidth = track.clientWidth;
        if (!slideWidth) return;
        const index = Math.round(track.scrollLeft / slideWidth);
        if (index !== currentIndex && index >= 0 && index < slides.length) {
          updateState(index);
        }
      }, 50);
    }, { passive: true });

    carousel.setAttribute("tabindex", "0");
    carousel.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        scrollToIndex((currentIndex - 1 + slides.length) % slides.length);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        scrollToIndex((currentIndex + 1) % slides.length);
      }
    });
  });

  document.querySelectorAll(".nav-mobile-menu").forEach((menu) => {
    menu.querySelectorAll(".nav-mobile-links a").forEach((link) => {
      link.addEventListener("click", () => {
        menu.open = false;
      });
    });
  });
})();

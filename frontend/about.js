const CERT_FILES = [
    "aromamassage.jpg",
    "b-s-spangentechnik.jpg",
    "breuss-massage.jpg",
    "existenzegruendungsseminar-fuer-fusspflege.jpg",
    "fussreflexzonenmassage.jpg",
    "gepruefte-fusspflegerin.jpg",
    "hautpflege.jpg",
    "hygiene-in-der-fusspflege.jpg",
    "japanische-lifting-gesichtsmassage.jpg",
    "japanische-manikuere.jpg",
    "kerzenmassage.jpg",
    "klassische-ganzkoerpermassage.jpg",
    "maderotherapie.jpg",
    "make-up-aufbaukurs.jpg",
    "make-up-grundkurs.jpg",
    "massagetherapeut.jpg",
    "medizinische-praeventive-fusspflege.jpg",
    "smart-pedikuere.jpg",
    "sportmassage.jpg",
    "trainingszertifikat.jpg"
];

const CERT_BASE_PATH = "/assets/images/zertifikate/";

const marquee = document.querySelector(".cert-marquee");
const track = document.getElementById("certMarqueeTrack");
const btnPrev = document.getElementById("certBtnPrev");
const btnNext = document.getElementById("certBtnNext");

let loopWidth = 0;
let offsetX = 0;
let rafId = null;
let lastFrameTime = null;
let isPaused = false;
let prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let manualPauseTimer = null;

const marqueeSpeed = (() => {
    const speedAttr = marquee?.dataset.speed;
    const parsed = speedAttr ? parseFloat(speedAttr) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 38;
})();

function buildCertificateTrack() {
    if (!track) {
        return;
    }

    marquee?.setAttribute("aria-busy", "true");
    const frag = document.createDocumentFragment();

    const createCard = (fileName, index) => {
        const card = document.createElement("div");
        card.className = "cert-card";
        card.innerHTML = `<img src="${CERT_BASE_PATH}${fileName}" alt="Zertifikat ${index + 1}: ${fileName.replace(/_/g, ' ')}">`;
        return card;
    };

    CERT_FILES.forEach((file, idx) => {
        frag.appendChild(createCard(file, idx));
    });
    CERT_FILES.forEach((file, idx) => {
        frag.appendChild(createCard(file, idx));
    });

    // If we already have content we want to preserve the offset so the
    // marquee doesn't restart from the beginning when re-built or on resize.
    const previousOffset = parseFloat(track.dataset.offset || '0') || 0;

    track.innerHTML = "";
    track.appendChild(frag);
    // Wait for images inside the track to load (so measurements are correct)
    const imgs = Array.from(track.querySelectorAll('img'));
    const whenImages = imgs.length ? Promise.all(imgs.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
        });
    })) : Promise.resolve();

    whenImages.then(() => {
        requestAnimationFrame(() => {
            const previousLoop = loopWidth;
            loopWidth = track.scrollWidth / 2;
            // If we had a previous loop width, scale the old offset to the new loop width
            if (previousLoop && previousLoop > 0) {
                offsetX = (previousOffset / previousLoop) * loopWidth;
            } else {
                offsetX = previousOffset || 0;
            }

            // keep offset within bounds
            if (offsetX <= -loopWidth) offsetX += loopWidth;
            if (offsetX > 0) offsetX -= loopWidth;

            track.style.transform = `translateX(${offsetX}px)`;
            // persist initial offset
            if (track) track.dataset.offset = String(offsetX);
            marquee?.setAttribute("aria-busy", "false");
            startMarquee();
        });
    });
}

function stepMarquee(timestamp) {
    if (isPaused || prefersReducedMotion || loopWidth === 0) {
        lastFrameTime = timestamp;
        rafId = requestAnimationFrame(stepMarquee);
        return;
    }

    if (lastFrameTime == null) {
        lastFrameTime = timestamp;
    }
    const delta = timestamp - lastFrameTime;
    lastFrameTime = timestamp;

    offsetX -= (marqueeSpeed * delta) / 1000;

    if (offsetX <= -loopWidth) {
        offsetX += loopWidth;
    }

    if (offsetX > 0) {
        offsetX -= loopWidth;
    }

    track.style.transform = `translateX(${offsetX}px)`;
    // persist offset so future rebuilds can pick up where we left off
    if (track) track.dataset.offset = String(offsetX);
    rafId = requestAnimationFrame(stepMarquee);
}

function startMarquee() {
    cancelAnimationFrame(rafId);
    lastFrameTime = null;
    rafId = requestAnimationFrame(stepMarquee);
}

function pauseMarquee() {
    isPaused = true;
}

function resumeMarquee() {
    isPaused = false;
}

function applyManualShift(direction) {
    if (!track || loopWidth === 0) {
        return;
    }
    const firstCard = track.querySelector(".cert-card");
    if (!firstCard) {
        return;
    }
    const cardWidth = firstCard.getBoundingClientRect().width;
    const computedStyles = window.getComputedStyle(track);
    const gap = parseFloat(computedStyles.columnGap || computedStyles.gap || "24");
    const step = cardWidth + (Number.isFinite(gap) ? gap : 24);

    offsetX += direction * step;

    while (offsetX <= -loopWidth) {
        offsetX += loopWidth;
    }
    while (offsetX > 0) {
        offsetX -= loopWidth;
    }

    track.style.transform = `translateX(${offsetX}px)`;
    // persist offset for rebuilds
    if (track) track.dataset.offset = String(offsetX);
}

function handleResize() {
    if (!track) {
        return;
    }
    const previousLoop = loopWidth;
    loopWidth = track.scrollWidth / 2;
    if (loopWidth === 0) {
        return;
    }
    const ratio = previousLoop ? offsetX / previousLoop : 0;
    offsetX = ratio * loopWidth;
}

function initCertificateMarquee() {
    if (!track) {
        return;
    }

    buildCertificateTrack();

    marquee?.addEventListener("mouseenter", pauseMarquee);
    marquee?.addEventListener("mouseleave", resumeMarquee);

    let lastManualAt = 0;
    const manualNavigation = (dir) => {
        // pause automatic move briefly so user can inspect
        pauseMarquee();
        applyManualShift(dir);
        // clear any existing manual pause timer
        if (manualPauseTimer) clearTimeout(manualPauseTimer);
        // resume after short delay
        manualPauseTimer = setTimeout(() => {
            resumeMarquee();
            manualPauseTimer = null;
        }, 1200);
        lastManualAt = Date.now();
    };

    // Support click, pointer and touchstart for better mobile responsiveness
    if (btnPrev) {
        btnPrev.addEventListener('pointerdown', (e) => { e.preventDefault(); manualNavigation(1); });
        btnPrev.addEventListener('click', (e) => { if (Date.now() - lastManualAt > 500) manualNavigation(1); });
    }
    if (btnNext) {
        btnNext.addEventListener('pointerdown', (e) => { e.preventDefault(); manualNavigation(-1); });
        btnNext.addEventListener('click', (e) => { if (Date.now() - lastManualAt > 500) manualNavigation(-1); });
    }

    window.addEventListener("resize", () => {
        handleResize();
    });
}

document.addEventListener("DOMContentLoaded", () => {
    initCertificateMarquee();
});


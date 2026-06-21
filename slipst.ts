import { signal, effect } from "@preact/signals-core";
import { debounce, isNotNil } from "es-toolkit";
import AnyTouch from "any-touch";

document.querySelectorAll(".slip > svg").forEach((svg) => {
  if (svg instanceof SVGElement) {
    svg.style.width = "100%";
    svg.style.height = "auto";
  }
});

/**
 * Parse the hash in the URL to get the current slip index and alter index.
 * The hash should be in the format "#slip-alter".
 */
function parseHash() {
  const hashGroups = /^(?<slip>\d+)(?:-(?<alter>\d+))?/.exec(
    location.hash.slice(1),
  )?.groups;

  let slip = parseInt(hashGroups?.slip ?? "1", 10);
  if (isNaN(slip) || slip < 1) {
    slip = 1;
  }

  let alter = parseInt(hashGroups?.alter ?? "1", 10);
  if (isNaN(alter) || alter < 1) {
    alter = 1;
  }

  return { slip, alter };
}

const { slip: initialSlip, alter: initialAlter } = parseHash();
const currentSlip = signal(initialSlip);
const currentSlipAlter = signal(initialAlter);
effect(() => {
  let hash = `#${currentSlip.value}`;
  if (currentSlipAlter.value > 1) {
    hash += `-${currentSlipAlter.value}`;
  }
  if (location.hash !== hash) {
    history.replaceState(null, "", hash);
  }
});
window.addEventListener("hashchange", () => {
  const { slip, alter } = parseHash();
  if (slip !== currentSlip.value) {
    currentSlip.value = slip;
  }
  if (alter !== currentSlipAlter.value) {
    currentSlipAlter.value = alter;
  }
});

const maxSlip = Array.from(document.querySelectorAll(".slip"))
  .map((slip) => {
    const attr = slip.getAttribute("data-slip");
    return attr !== null ? parseInt(attr, 10) : 0;
  })
  .reduce((a, b) => Math.max(a, b), 0);
const screenCounter = document.getElementById("screen-counter");
const screenCountAttr = screenCounter?.getAttribute("data-screen-count");
const hasScreenCountAttr =
  screenCountAttr !== undefined && screenCountAttr !== null;
const maxScreenFromAttr = hasScreenCountAttr
  ? parseInt(screenCountAttr, 10)
  : Number.NaN;
const numberedAttr = "data-screen-numbering";
const screenStarts = Array.from(
  new Set(
    [
      1,
      ...Array.from(document.querySelectorAll(".slip[data-slip-up]")).map(
        (slip) => {
          const attr = slip.getAttribute("data-slip");
          return attr !== null ? parseInt(attr, 10) : 0;
        },
      ),
    ].filter((slipIndex) => !isNaN(slipIndex) && slipIndex > 0),
  ),
).sort((a, b) => a - b);
const screens = screenStarts.map((start, index) => {
  const slip = document.querySelector(`[data-slip="${start}"]`);
  const numbered =
    !(slip instanceof HTMLElement) ||
    slip.getAttribute(numberedAttr) !== "false";
  return {
    start,
    end: screenStarts[index + 1] ?? Number.POSITIVE_INFINITY,
    numbered,
  };
});
const numberedScreens = screens.filter((screen) => screen.numbered);
const maxScreen =
  !isNaN(maxScreenFromAttr) && maxScreenFromAttr >= 0
    ? maxScreenFromAttr
    : numberedScreens.length;
const screenIndexByStart = new Map(
  numberedScreens.map((screen, index) => [screen.start, index + 1] as const),
);
const findScreen = (slipIndex: number) =>
  screens.findLast((screen) => screen.start <= slipIndex);

function parseIntAttr(element: Element, attr: string, fallback: number) {
  const value = element.getAttribute(attr);
  if (value === null) {
    return fallback;
  }
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? fallback : parsed;
}

function currentAlterIndex() {
  return currentSlipAlter.value > 0 ? currentSlipAlter.value : 1;
}

/**
 * Map from slip index to number of alters.
 */
const slipAlters = new Map(
  Array.from(document.querySelectorAll(".slip")).map((slip) => {
    const attrSlip = slip.getAttribute("data-slip");
    const attrAlter = slip.getAttribute("data-slip-alter-num");
    const slipIndex = attrSlip !== null ? parseInt(attrSlip, 10) : 0;
    const alterNum = attrAlter !== null ? parseInt(attrAlter, 10) : 1;
    return [slipIndex, alterNum] as const;
  }),
);

/**
 * Go to the next slip or alter.
 */
function nextSlip() {
  const alterNum = slipAlters.get(currentSlip.value) ?? 1;
  if (currentSlipAlter.value < alterNum) {
    currentSlipAlter.value += 1;
  } else if (currentSlip.value < maxSlip) {
    currentSlip.value += 1;
    currentSlipAlter.value = 1;
  }
}

/**
 * Go to the previous slip or alter.
 */
function previousSlip() {
  if (currentSlipAlter.value > 1) {
    currentSlipAlter.value -= 1;
  } else if (currentSlip.value > 1) {
    currentSlip.value -= 1;
    const alterNum = slipAlters.get(currentSlip.value) ?? 1;
    currentSlipAlter.value = alterNum;
  }
}

const main = document.querySelector("main");
if (main) {
  main.addEventListener("click", nextSlip);
  main.addEventListener(
    "wheel",
    debounce((event) => (event.deltaY > 0 ? nextSlip() : previousSlip()), 50, {
      edges: ["leading"],
    }),
  );
  const anyTouch = new AnyTouch(main);
  anyTouch.on("swipeup", nextSlip);
  anyTouch.on("swipeleft", nextSlip);
  anyTouch.on("swiperight", previousSlip);
  anyTouch.on("swipedown", previousSlip);
}
const containerElement = document.getElementById("container");
const videoLayer =
  containerElement instanceof HTMLElement
    ? document.createElement("div")
    : undefined;
if (videoLayer !== undefined) {
  videoLayer.className = "slip-video-layer";
  containerElement?.append(videoLayer);
}
document.addEventListener("keydown", (event) => {
  if (
    ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(event.key)
  ) {
    nextSlip();
  } else if (
    ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)
  ) {
    previousSlip();
  }
});

function isActiveSlipAlter(slip: HTMLElement) {
  return (
    parseIntAttr(slip, "data-slip", 0) === currentSlip.value &&
    parseIntAttr(slip, "data-slip-alter-idx", 1) === currentAlterIndex()
  );
}

function findVideoMarker(slip: HTMLElement, markerColor: string) {
  const svg = slip.querySelector("svg");
  if (!(svg instanceof SVGElement)) {
    return undefined;
  }

  const marker = markerColor.trim().toLowerCase();
  return Array.from(svg.querySelectorAll("*")).find((element) => {
    if (!(element instanceof SVGGraphicsElement)) {
      return false;
    }

    const fill = element.getAttribute("fill")?.trim().toLowerCase();
    const stroke = element.getAttribute("stroke")?.trim().toLowerCase();
    if (fill === marker || stroke === marker) {
      return true;
    }

    const style = window.getComputedStyle(element);
    return (
      style.fill.trim().toLowerCase() === marker ||
      style.stroke.trim().toLowerCase() === marker
    );
  }) as SVGGraphicsElement | undefined;
}

type SlipVideo = {
  host: HTMLElement;
  video: HTMLVideoElement;
};

const videosByKey = new Map<string, SlipVideo>();
const startedVideoKeys = new Set<string>();

function videoGroupKey(box: HTMLElement, video?: HTMLVideoElement) {
  const name = box.getAttribute("data-slip-video");
  if (name !== null && name !== "") {
    return name;
  }

  return (
    video?.currentSrc ||
    video?.querySelector("source")?.getAttribute("src") ||
    undefined
  );
}

function hideVideoHost(video: SlipVideo) {
  video.host.style.opacity = "0";
  video.host.style.pointerEvents = "none";
}

function copyVideoBoxStyle(host: HTMLElement, box: HTMLElement) {
  const style = box.getAttribute("style") ?? "";
  if (host.dataset.slipVideoStyle !== style) {
    host.style.cssText = style;
    host.dataset.slipVideoStyle = style;
  }
}

function positionVideos() {
  if (videoLayer === undefined) {
    return;
  }

  const activeVideoKeys = new Set<string>();
  const layerRect = videoLayer.getBoundingClientRect();

  document.querySelectorAll(".slip-video-box").forEach((box) => {
    if (!(box instanceof HTMLElement)) {
      return;
    }

    box.classList.add("slip-video-slot");
    box.style.pointerEvents = "none";

    const slip = box.closest(".slip");
    if (!(slip instanceof HTMLElement)) {
      return;
    }

    const markerColor = box.getAttribute("data-slip-video-marker");
    if (markerColor === null) {
      return;
    }

    const marker = findVideoMarker(slip, markerColor);
    if (marker === undefined) {
      return;
    }

    const markerRect = marker.getBoundingClientRect();
    if (markerRect.width === 0 || markerRect.height === 0) {
      return;
    }

    marker.style.opacity = "0";

    if (!isActiveSlipAlter(slip)) {
      return;
    }

    const key = videoGroupKey(box);
    const video = key === undefined ? undefined : videosByKey.get(key);
    if (key === undefined || video === undefined || activeVideoKeys.has(key)) {
      return;
    }

    activeVideoKeys.add(key);
    copyVideoBoxStyle(video.host, box);
    video.host.style.left = `${markerRect.left - layerRect.left}px`;
    video.host.style.top = `${markerRect.top - layerRect.top}px`;
    video.host.style.width = `${markerRect.width}px`;
    video.host.style.height = `${markerRect.height}px`;
    video.host.style.opacity = "1";
    video.host.style.pointerEvents = "auto";
  });

  videosByKey.forEach((video, key) => {
    if (!activeVideoKeys.has(key)) {
      hideVideoHost(video);
    }
  });
}

function setupVideoElements() {
  if (videoLayer === undefined) {
    return;
  }

  document.querySelectorAll(".slip-video-box").forEach((box) => {
    if (!(box instanceof HTMLElement)) {
      return;
    }

    box.classList.add("slip-video-slot");
    box.setAttribute("aria-hidden", "true");

    const video = box.querySelector("video");
    if (!(video instanceof HTMLVideoElement)) {
      return;
    }

    const key = videoGroupKey(box, video);
    if (key === undefined) {
      return;
    }

    const sharedVideo = videosByKey.get(key)?.video;
    if (sharedVideo === undefined) {
      const host = document.createElement("div");
      host.className = "slip-video-host";
      host.dataset.slipVideo = key;
      host.append(video);
      hideVideoHost({ host, video });
      stopDeckNavigation(host);
      videosByKey.set(key, { host, video });
      videoLayer.append(host);
      video.addEventListener("loadedmetadata", positionVideos);
    } else if (sharedVideo !== video) {
      video.remove();
    }
  });
}

function syncVideos() {
  document.querySelectorAll(".slip-video-box").forEach((box) => {
    if (!(box instanceof HTMLElement)) {
      return;
    }

    const slip = box.closest(".slip");
    if (!(slip instanceof HTMLElement)) {
      return;
    }

    const key = videoGroupKey(box);
    const video = key === undefined ? undefined : videosByKey.get(key);
    if (key === undefined || video === undefined) {
      return;
    }

    const active = isActiveSlipAlter(slip);

    if (!active) {
      return;
    }

    const shouldAutoplay =
      box.getAttribute("data-slip-video-autoplay") === "true";
    if (shouldAutoplay && !startedVideoKeys.has(key)) {
      startedVideoKeys.add(key);
      video.video.dataset.slipVideoStarted = "true";
      void video.video.play().catch(() => {});
    }
  });
}

function stopDeckNavigation(element: Element) {
  element.addEventListener("click", (event) => event.stopPropagation());
  element.addEventListener("pointerdown", (event) => event.stopPropagation());
  element.addEventListener("wheel", (event) => event.stopPropagation());
}

document.querySelectorAll(".slip-video-box").forEach(stopDeckNavigation);
setupVideoElements();

effect(() => {
  document.querySelectorAll(".slip").forEach((slip) => {
    const attrSlip = slip.getAttribute("data-slip");
    const slipIndex = attrSlip !== null ? parseInt(attrSlip, 10) : 0;

    const attrAlter = slip.getAttribute("data-slip-alter-idx");
    const alterIdx = attrAlter !== null ? parseInt(attrAlter, 10) : 1;

    if (slip instanceof HTMLElement) {
      if (slipIndex < currentSlip.value) {
        // Previous slips, only show the last alter.
        if (alterIdx !== (slipAlters.get(slipIndex) ?? 1)) {
          slip.style.opacity = "0";
        } else {
          slip.style.opacity = "1";
        }
      } else if (slipIndex === currentSlip.value) {
        // Current slip, show the current alter.
        if (alterIdx === currentSlipAlter.value) {
          slip.style.opacity = "1";
        } else {
          slip.style.opacity = "0";
        }
      } else {
        // Future slips, hide all alters.
        slip.style.opacity = "0";
      }
    }
  });
  positionVideos();
  syncVideos();
});

effect(() => {
  if (screenCounter) {
    const screen = findScreen(currentSlip.value);
    if (screen === undefined || !screen.numbered || maxScreen === 0) {
      screenCounter.hidden = true;
      return;
    }

    const currentScreen = screenIndexByStart.get(screen.start) ?? 1;
    screenCounter.hidden = false;
    screenCounter.textContent = `${currentScreen} / ${maxScreen}`;
  }
});

type SlipUp = {
  up: string;
  dy: string | null;
};

function slipElementForLayout(slipIndex: number) {
  const alterIndex =
    slipIndex === currentSlip.value
      ? currentAlterIndex()
      : (slipAlters.get(slipIndex) ?? 1);
  const slip = document.querySelector(
    `[data-slip="${slipIndex}"][data-slip-alter-idx="${alterIndex}"]`,
  );
  if (slip instanceof HTMLElement) {
    return slip;
  }

  const fallback = document.querySelector(`[data-slip="${slipIndex}"]`);
  return fallback instanceof HTMLElement ? fallback : undefined;
}

function upFromElement(element: Element): SlipUp | undefined {
  const up = element.getAttribute("data-slip-up");
  if (up === null) {
    return undefined;
  }

  return {
    up,
    dy: element.getAttribute("data-slip-dy"),
  };
}

function upForSlip(slipIndex: number): SlipUp | undefined {
  const slip = slipElementForLayout(slipIndex);
  if (slip === undefined) {
    return undefined;
  }

  const action = slip.querySelector(".slip-action[data-slip-up]");
  if (action instanceof HTMLElement) {
    return upFromElement(action);
  }

  return upFromElement(slip);
}

const layoutEffect = () => {
  // Find the nearest slip with a "data-slip-up" attribute, starting from the current slip and going upwards.
  let currentUp = upForSlip(currentSlip.value);

  for (let i = currentSlip.value - 1; i > 0; i--) {
    if (currentUp !== undefined) break;
    currentUp = upForSlip(i);
  }

  if (currentUp !== undefined) {
    const anchors = document.querySelectorAll(`[data-slip="${currentUp.up}"]`);
    const anchor = Array.from(anchors)
      .filter((anchor) => anchor instanceof HTMLElement)
      .filter(
        (anchor) => window.getComputedStyle(anchor).display !== "none",
      )[0];
    const container = document.getElementById("container");
    if (anchor instanceof HTMLElement && container instanceof HTMLElement) {
      if (isNotNil(currentUp.dy)) {
        const dyValue = parseFloat(currentUp.dy);
        container.style.top = `calc(${-anchor.offsetTop}px - ${dyValue} * var(--slip-1cm))`;
      } else {
        container.style.top = `${-anchor.offsetTop}px`;
      }
    }
  } else {
    const container = document.getElementById("container");
    if (container instanceof HTMLElement) {
      container.style.top = "0";
    }
  }
};
effect(() => {
  layoutEffect();
  positionVideos();
});
if (document.defaultView) {
  document.defaultView.addEventListener("resize", () => {
    document.documentElement.style.setProperty("--transition-duration", "0s");
    layoutEffect();
    positionVideos();
    setTimeout(() => {
      document.documentElement.style.setProperty(
        "--transition-duration",
        "0.5s",
      );
      positionVideos();
    }, 1);
  });
}
window.addEventListener("load", () => {
  positionVideos();
  syncVideos();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    syncVideos();
  }
});

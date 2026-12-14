"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
} from "lucide-react";
import {
  defaultPoster,
  videoPoster,
  type BannerView,
} from "@/lib/banner-types";
import { Button } from "./ui/button";

const imageWidths = [640, 960, 1280, 1600, 1920];

function cloudinaryImage(url: string, width: number) {
  if (!url.includes("https://res.cloudinary.com/")) return url;
  if (!url.includes("/image/upload/")) return url;
  return url.replace(
    "/image/upload/",
    "/image/upload/f_auto,q_auto,c_limit,w_" + width + "/",
  );
}
function imageSrcSet(url: string) {
  if (!url.includes("https://res.cloudinary.com/") || !url.includes("/image/upload/"))
    return undefined;
  return imageWidths
    .map((width) => cloudinaryImage(url, width) + " " + width + "w")
    .join(", ");
}
function cloudinaryVideo(url: string) {
  if (!url.includes("https://res.cloudinary.com/")) return url;
  if (!url.includes("/video/upload/")) return url;
  return url.replace(
    "/video/upload/",
    "/video/upload/f_auto,q_auto,w_1920,c_limit/",
  );
}
function posterFor(banner: BannerView) {
  const options = banner.banner;
  if (!options) return defaultPoster;
  if (options.posterUrl) return options.posterUrl;
  if (options.mediaType === "video")
    return options.mediaUrl.includes("/video/upload/")
      ? videoPoster(options)
      : defaultPoster;
  return options.mediaUrl || defaultPoster;
}
function isExternal(href: string) {
  return /^https:\/\//i.test(href);
}

export function Hero({
  banners,
  location,
}: {
  banners: BannerView[];
  location: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [needsPlay, setNeedsPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const banner = banners[banners.length ? index % banners.length : 0];
  const options = banner?.banner;
  const isVideo = options?.mediaType === "video";
  const poster = banner ? posterFor(banner) : defaultPoster;
  const showVideo = !!banner && isVideo && !reduced && !failed[banner.id];
  const autoplay = options?.autoplay ?? true;

  const advance = useCallback(() => {
    setIndex((current) => (current + 1) % Math.max(1, banners.length));
    setNeedsPlay(false);
    setPlaying(false);
  }, [banners.length]);

  useEffect(() => {
    if (!banner) return;
    // Do not rotate a paused film before the visitor has seen it.
    if (paused || reduced || banners.length < 2) return;
    if (isVideo && (!autoplay && !playing)) return;
    if (needsPlay) return;
    const timer = window.setTimeout(advance, isVideo ? 11000 : 8500);
    return () => window.clearTimeout(timer);
  }, [
    advance,
    autoplay,
    banner,
    banners.length,
    isVideo,
    needsPlay,
    paused,
    playing,
    reduced,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !banner || !options || options.mediaType !== "video")
      return;
    if (reduced || failed[banner.id] || !options.autoplay) return;
    // A muted inline video is allowed to autoplay by every modern browser.
    video.muted = options.muted;
    const attempt = video.play();
    if (attempt) attempt.catch(() => setNeedsPlay(true));
  }, [banner, failed, options, reduced]);

  if (!banner) return null;

  const mediaUrl = options?.mediaUrl || banner.media?.url || defaultPoster;
  const background = isVideo ? poster : mediaUrl;
  const backgroundSrc = cloudinaryImage(background, 1600);
  const backgroundSet = imageSrcSet(background);
  const buttonText = options?.buttonText || "Explore menu";
  const buttonUrl = options?.buttonUrl || "/menu";
  const external = isExternal(buttonUrl);

  function move(step: number) {
    setIndex(
      (current) =>
        (current + step + banners.length) % Math.max(1, banners.length),
    );
    setNeedsPlay(false);
    setPlaying(false);
    setPaused(true);
  }
  function startVideo() {
    const video = videoRef.current;
    if (!video) return;
    const attempt = video.play();
    if (attempt)
      attempt
        .then(() => setNeedsPlay(false))
        .catch(() => setNeedsPlay(true));
  }
  const number = (value: number) => String(value).padStart(2, "0");
  const motionProps = reduced
    ? { initial: false as const, animate: { opacity: 1 } }
    : {
        initial: { opacity: 0, y: 26 },
        animate: { opacity: 1, y: 0 },
      };

  return (
    <section
      className="hero"
      aria-label="Restaurant highlights"
      aria-roledescription="carousel"
    >
      <div className="hero-media">
        <AnimatePresence initial={false}>
          <motion.div
            key={banner.id}
            className="hero-frame"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.9, ease: "easeOut" }}
          >
            {showVideo ? (
              <video
                ref={(element) => {
                  if (element) videoRef.current = element;
                }}
                className="hero-video"
                src={cloudinaryVideo(mediaUrl)}
                poster={cloudinaryImage(poster, 1600)}
                autoPlay={!reduced && autoplay}
                loop={options?.loop ?? true}
                muted={options?.muted ?? true}
                playsInline
                preload={autoplay ? "auto" : "metadata"}
                disablePictureInPicture
                disableRemotePlayback
                aria-hidden="true"
                tabIndex={-1}
                onPlay={() => {
                  setPlaying(true);
                  setNeedsPlay(false);
                }}
                onPause={() => setPlaying(false)}
                onError={() =>
                  setFailed((current) => ({
                    ...current,
                    [banner.id]: true,
                  }))
                }
                onEnded={() => {
                  if (!(options?.loop ?? true) && !paused && banners.length > 1)
                    advance();
                }}
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- Cloudinary supplies responsive formats and widths. */
              <img
                className="hero-image"
                src={backgroundSrc}
                srcSet={backgroundSet}
                sizes="100vw"
                alt=""
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "auto"}
                onError={(event) => {
                  if (event.currentTarget.getAttribute("src") !== defaultPoster)
                    event.currentTarget.src = defaultPoster;
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <motion.div
            key={banner.id + "-location"}
            className="eyebrow hero-location"
            {...motionProps}
            transition={{ duration: reduced ? 0 : 0.55, ease: "easeOut" }}
          >
            <span className="dash" />
            <MapPin size={14} />
            {location}
          </motion.div>
          <motion.h1
            key={banner.id + "-title"}
            {...motionProps}
            transition={{
              duration: reduced ? 0 : 0.9,
              delay: reduced ? 0 : 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            {banner.title}
            {banner.subtitle && <em>{banner.subtitle}</em>}
          </motion.h1>
          {banner.description && (
            <motion.p
              key={banner.id + "-copy"}
              {...motionProps}
              transition={{
                duration: reduced ? 0 : 0.8,
                delay: reduced ? 0 : 0.2,
                ease: "easeOut",
              }}
            >
              {banner.description}
            </motion.p>
          )}
          <motion.div
            key={banner.id + "-actions"}
            className="hero-actions"
            {...motionProps}
            transition={{
              duration: reduced ? 0 : 0.75,
              delay: reduced ? 0 : 0.32,
              ease: "easeOut",
            }}
          >
            <Button asChild>
              <Link
                href={buttonUrl}
                {...(external
                  ? { target: "_blank", rel: "noreferrer" }
                  : {})}
              >
                {buttonText} <ArrowRight size={17} />
              </Link>
            </Button>
            <Link className="hero-secondary" href="/about">
              Our story <ArrowUpRight size={16} />
            </Link>
          </motion.div>
        </div>
        {banners.length > 1 && (
          <div className="carousel-controls">
            <span className="slide-count">
              {number(index + 1)} <i>/</i> <small>{number(banners.length)}</small>
            </span>
            <div className="slide-lines">
              {banners.map((item, position) => (
                <button
                  key={item.id}
                  className={position === index ? "selected" : ""}
                  aria-label={"Show slide " + (position + 1)}
                  aria-pressed={position === index}
                  onClick={() => {
                    setIndex(position);
                    setNeedsPlay(false);
                    setPlaying(false);
                    setPaused(true);
                  }}
                />
              ))}
            </div>
            <div className="slide-arrows">
              <button onClick={() => move(-1)} aria-label="Previous banner">
                <ChevronLeft size={16} />
              </button>
              <button onClick={() => move(1)} aria-label="Next banner">
                <ChevronRight size={16} />
              </button>
              <button
                onClick={() => setPaused(!paused)}
                aria-label={paused ? "Play banners" : "Pause banners"}
              >
                {paused ? <Play size={12} /> : <Pause size={12} />}
              </button>
            </div>
          </div>
        )}
      </div>
      {showVideo && (!autoplay || needsPlay) && !playing && (
        <button className="hero-play" type="button" onClick={startVideo}>
          <Play size={15} fill="currentColor" /> Watch film
        </button>
      )}
    </section>
  );
}

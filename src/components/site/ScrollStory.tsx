import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "@/lib/motion";

const chapters = [
  {
    kicker: "BUILD · 01 / 03",
    title: "Coffee, made tangible",
    sentence: "A thoughtful storefront brings a neighborhood roaster’s menu to life.",
    link: "Explore the shop demo",
    href: "/demos/roast-bean.html",
    screen: "/media/roast-bean-screen.png",
    screenAlt: "Roast & Bean demo storefront with three sample coffees",
    phone: "boardready",
  },
  {
    kicker: "AUTOMATE · 02 / 03",
    title: "Bookings, handled quietly",
    sentence: "A small studio can review its calendar and incoming requests in one place.",
    link: "View the booking desk",
    href: "/demos/bookings-dashboard.html",
    screen: "/media/bookings-dashboard.png",
    screenAlt: "Fieldnote Studio demo booking dashboard with sample appointments",
    phone: "inbox",
  },
  {
    kicker: "BREAK · 03 / 03",
    title: "Find, fix, verify",
    sentence: "A local invite-flow check finds one unsafe destination, then confirms the fix.",
    link: "Open the local security lab",
    href: "/demos/security-lab.html",
    screen: "/media/security-finding.png",
    screenAlt: "Local booking-app security demo showing one open invite destination finding",
    phone: "none",
  },
];

export function ScrollStory() {
  const story = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = story.current;
      if (!root) return;

      const media = gsap.matchMedia();
      media.add(`(min-width: 768px) and ${MOTION_OK}`, () => {
        const scenes = gsap.utils.toArray<HTMLElement>("[data-story-scene]", root);
        const [build, automate, security] = scenes;
        const finding = root.querySelector<HTMLElement>("[data-security-finding]");
        const fixed = root.querySelector<HTMLElement>("[data-security-fixed]");
        const buildDisplay = root.querySelector<HTMLElement>("[data-build-display]");
        const buildImage = root.querySelector<HTMLImageElement>("[data-build-image]");
        if (
          scenes.length !== 3 ||
          !build ||
          !automate ||
          !security ||
          !finding ||
          !fixed ||
          !buildDisplay ||
          !buildImage
        )
          return;

        root.classList.add("scroll-story--pinned");
        gsap.set(scenes.slice(1), { autoAlpha: 0, y: 18 });
        gsap.set(fixed, { autoAlpha: 0 });
        const refreshOnBuildImageLoad = () => ScrollTrigger.refresh();
        buildImage.addEventListener("load", refreshOnBuildImageLoad);

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            pin: root,
            start: "top top",
            end: () => `+=${window.innerHeight * 3}`,
            scrub: 0.65,
            invalidateOnRefresh: true,
          },
        });

        timeline
          .to(
            buildImage,
            {
              y: () => -Math.max(0, buildImage.scrollHeight - buildDisplay.clientHeight),
              duration: 1,
              ease: "none",
            },
            0,
          )
          .to(build, { autoAlpha: 0, y: -16, duration: 0.2 }, 0.95)
          .to(automate, { autoAlpha: 1, y: 0, duration: 0.2 }, 0.95)
          .to(automate, { autoAlpha: 0, y: -16, duration: 0.2 }, 1.85)
          .to(security, { autoAlpha: 1, y: 0, duration: 0.2 }, 1.85)
          .to(finding, { autoAlpha: 0, duration: 0.35 }, 2.6)
          .to(fixed, { autoAlpha: 1, duration: 0.35 }, 2.6);

        return () => {
          buildImage.removeEventListener("load", refreshOnBuildImageLoad);
          root.classList.remove("scroll-story--pinned");
        };
      });

      return () => media.revert();
    },
    { scope: story },
  );

  return (
    <section
      className="scroll-story"
      ref={story}
      aria-label="Three chapters: build, automate, and test"
    >
      <div className="scroll-story__pin">
        {chapters.map((chapter, index) => (
          <article
            className="scroll-story__scene"
            data-story-scene
            key={chapter.title}
            aria-label={`Chapter ${index + 1} of 3`}
          >
            <div className="scroll-story__copy">
              <p className="scroll-story__kicker">{chapter.kicker}</p>
              <h2>{chapter.title}</h2>
              <p className="scroll-story__sentence">{chapter.sentence}</p>
              <a className="scroll-story__link" href={chapter.href}>
                {chapter.link} <span aria-hidden="true">↗</span>
              </a>
            </div>
            <div className="scroll-story__devices">
              <div className="scroll-story__laptop">
                <img
                  className="scroll-story__laptop-body"
                  src="/media/hero-laptop-coffee.png"
                  alt=""
                  aria-hidden="true"
                />
                {index !== 2 && (
                  <div
                    className="scroll-story__screen"
                    data-build-display={index === 0 ? "" : undefined}
                  >
                    <img
                      className={`scroll-story__screen-image${index === 0 ? " scroll-story__screen-image--build" : ""}`}
                      src={index === 0 ? "/media/roast-bean-fullpage.png" : chapter.screen}
                      alt={chapter.screenAlt}
                      data-build-image={index === 0 ? "" : undefined}
                    />
                  </div>
                )}
                {index === 2 && (
                  <>
                    <div
                      className="scroll-story__screen scroll-story__screen--finding"
                      data-security-finding
                    >
                      <img
                        className="scroll-story__screen-image"
                        src="/media/security-finding.png"
                        alt=""
                        aria-hidden="true"
                      />
                    </div>
                    <div
                      className="scroll-story__screen scroll-story__screen--fixed"
                      data-security-fixed
                    >
                      <img
                        className="scroll-story__screen-image"
                        src="/media/security-fixed.png"
                        alt=""
                        aria-hidden="true"
                      />
                    </div>
                  </>
                )}
              </div>
              {chapter.phone === "boardready" && (
                <img
                  className="scroll-story__boardready"
                  src="/media/hero-boardready-phone-cutout.png"
                  alt="BoardReady student planning app demo on a phone"
                />
              )}
              {chapter.phone === "inbox" && (
                <div className="scroll-story__phone">
                  <img
                    src="/media/social-inbox-screen.png"
                    alt="Static scripted social inbox conversation demo on a phone"
                  />
                </div>
              )}
              {index === 2 && (
                <img
                  className="scroll-story__mobile-fixed"
                  src="/media/security-fixed.png"
                  alt="The same local security demo after its invite destination fix"
                />
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

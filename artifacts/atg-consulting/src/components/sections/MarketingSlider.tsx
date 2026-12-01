import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

type MarketingSlide = { title: string; content: ReactNode };

export default function MarketingSlider({ label, slides, dark = false }: {
  label: string;
  slides: readonly MarketingSlide[];
  dark?: boolean;
}) {
  const trackId = useId();
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function select(index: number) {
    const element = track.current;
    const slide = element?.children.item(index);
    if (!element || !slide) return;
    const left = slide.getBoundingClientRect().left - element.getBoundingClientRect().left + element.scrollLeft;
    element.scrollTo({ left });
  }

  function updateActive() {
    const element = track.current;
    if (!element || element.children.length < 2) return;
    const first = element.children[0];
    const second = element.children[1];
    const stride = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    if (stride > 0) setActive(Math.round(element.scrollLeft / stride));
  }

  return (
    <div className={dark ? "marketing-slider marketing-slider-dark" : "marketing-slider"} role="region"
      aria-roledescription="carousel" aria-label={label}>
      <div className="marketing-slider-controls">
        <p className="marketing-slider-label" aria-live="polite" aria-atomic="true">
          <span>{label}</span> <span className="marketing-slider-count">{active + 1} / {slides.length}</span>
        </p>
        <div className="marketing-slider-arrows">
          <button type="button" aria-label="Previous slide" aria-controls={trackId} aria-disabled={active === 0}
            onClick={() => select(active - 1)}><ArrowLeft size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Next slide" aria-controls={trackId} aria-disabled={active === slides.length - 1}
            onClick={() => select(active + 1)}><ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="marketing-slider-track" id={trackId} ref={track} tabIndex={0} aria-label={label + " slides"}
        onScroll={updateActive} onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          const keys: Record<string, number> = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: slides.length - 1 };
          const index = keys[event.key];
          if (index === undefined) return;
          event.preventDefault();
          select(index);
        }}>
        {slides.map(({ title, content }, index) => (
          <div className="marketing-slider-slide" key={title} role="group" aria-roledescription="slide"
            aria-label={title + ", " + (index + 1) + " of " + slides.length}
            aria-hidden={index !== active} inert={index !== active}>
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}

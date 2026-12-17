"use client";

import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "./ui-icon";

const steps: { title: string; description: string; icon: IconName; label: string }[] = [
  { title: "Automated AI replies", description: "Answer common questions in your business’s voice, with a human handoff when it matters.", icon: "sparkles", label: "AI agent" },
  { title: "Targeted opted-in broadcasts", description: "Organise your audience with tags and send relevant messages to opted-in contacts.", icon: "megaphone", label: "Broadcasts" },
  { title: "Click-to-WhatsApp ad lead capture", description: "See the ad that started a conversation and keep each new lead’s context close.", icon: "target", label: "Lead capture" },
  { title: "Schedule your WhatsApp campaigns", description: "Choose a future time for your campaign and reach customers when it suits your business.", icon: "clock", label: "Scheduling" },
];
const dates = ["Fri 20", "Sat 21", "Sun 22", "Mon 23"];

function ProductPreview({ index }: { index: number }) {
  const [date, setDate] = useState("Sat 21");
  const [scheduled, setScheduled] = useState(false);
  if (index === 0) return <div className="showcase-mock showcase-ai">
    <div className="showcase-mock-header"><span className="showcase-mock-icon"><Icon name="sparkles" size={18} /></span><div><strong>AI assistant</strong><small><i /> Ready to help</small></div><span className="showcase-mock-more">•••</span></div>
    <div className="showcase-chat"><span className="showcase-chat-date">TODAY</span><p className="showcase-chat-in">Hi! Do you deliver to Pune?</p><p className="showcase-chat-out">Yes, we do! I can help you find the right delivery option. <small>10:24 <Icon name="checkCheck" size={12} /></small></p></div>
    <div className="showcase-mock-footer"><Icon name="sparkles" size={15} /> Answers based on your knowledge</div>
  </div>;
  if (index === 1) return <div className="showcase-mock showcase-audience">
    <div className="showcase-mock-heading"><span className="showcase-mock-icon"><Icon name="megaphone" size={18} /></span><span className="showcase-preview-pill">CAMPAIGN</span></div>
    <h3>Choose your audience</h3><p>Send a message to the people who want to hear from you.</p>
    <div className="showcase-input-label">AUDIENCE TAGS</div><div className="showcase-tags"><span>Returning customers <Icon name="check" size={12} /></span><span>Summer collection <Icon name="check" size={12} /></span></div>
    <div className="showcase-audience-count"><span className="showcase-mini-avatars"><i>A</i><i>R</i><i>S</i></span><div><strong>1,248 contacts</strong><small>Opted in to receive messages</small></div><Icon name="check" size={17} /></div>
    <div className="showcase-mock-button">Continue <Icon name="arrowRight" size={15} /></div>
  </div>;
  if (index === 2) return <div className="showcase-mock showcase-lead">
    <div className="showcase-mock-heading"><span className="showcase-mock-icon"><Icon name="target" size={18} /></span><span className="showcase-preview-pill">NEW LEAD</span></div>
    <h3>A new conversation</h3><p>Someone discovered your business through an ad.</p>
    <div className="showcase-lead-person"><span>P</span><div><strong>Priya Sharma</strong><small>Interested in your services</small></div><i /></div>
    <div className="showcase-lead-source"><span>AD SOURCE</span><strong>Summer collection campaign</strong><small><Icon name="message" size={14} /> Started a WhatsApp conversation</small></div>
    <div className="showcase-mock-button">View lead <Icon name="arrowRight" size={15} /></div>
  </div>;
  return <div className="showcase-schedule-wrap"><div className="showcase-floating-label"><Icon name="clock" size={14} /> Up to 2 months ahead</div><div className="showcase-mock showcase-schedule">
    <div className="showcase-mock-heading"><span className="showcase-mock-icon"><Icon name="clock" size={18} /></span><span className="showcase-preview-pill">CAMPAIGN</span></div>
    <h3>Schedule broadcast</h3><p>Pick the right moment to reach your audience.</p>
    <div className="showcase-input-label">SELECT A DATE</div><div className="showcase-date-options" aria-label="Example dates">{dates.map((item) => <button type="button" key={item} className={date === item ? "selected" : ""} aria-pressed={date === item} onClick={() => { setDate(item); setScheduled(false); }}><span>{item.split(" ")[0]}</span><strong>{item.split(" ")[1]}</strong></button>)}</div>
    <div className="showcase-time"><span><Icon name="clock" size={16} /> 6:00 PM IST</span><Icon name="chevronDown" size={15} /></div>
    <button type="button" className="showcase-mock-button" onClick={() => setScheduled(true)}>Schedule <Icon name="arrowRight" size={15} /></button>
    {scheduled && <p className="showcase-preview-note" role="status">Preview only — no campaign was scheduled.</p>}
  </div></div>;
}

export function GuidedDemo() {
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const section = useRef<HTMLElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const reduced = useReducedMotion();
  const paused = hovering || focused || !visible || !pageVisible || reduced !== false;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    if (section.current) observer.observe(section.current);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", updateVisibility); };
  }, []);
  function choose(index: number) { setActive(index); setCycle((current) => current + 1); }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % steps.length;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + steps.length) % steps.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = steps.length - 1;
    else return;
    event.preventDefault(); choose(next); tabs.current[next]?.focus();
  }

  return <section ref={section} className="showcase-section" aria-labelledby="showcase-title" onPointerEnter={() => setHovering(true)} onPointerLeave={() => { setHovering(false); setCycle((current) => current + 1); }} onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setFocused(false); setCycle((current) => current + 1); } }}>
    <div className="living-wrap showcase-grid">
      <div className="showcase-copy">
        <p className="showcase-eyebrow"><span /> WHATSAPP AUTOMATION &amp; BROADCASTS</p>
        <h2 id="showcase-title">Make every message <em>mean more.</em></h2>
        <p className="showcase-intro">More thoughtful conversations, all from one workspace.</p>
        <div className="showcase-tabs" role="tablist" aria-label="Explore Anra features" aria-orientation="vertical">
          {steps.map((step, index) => <button ref={(node) => { tabs.current[index] = node; }} key={step.title} id={`showcase-tab-${index}`} className={`showcase-tab ${active === index ? "is-active" : ""}`} type="button" role="tab" aria-selected={active === index} aria-controls={`showcase-panel-${index}`} tabIndex={active === index ? 0 : -1} onClick={() => choose(index)} onPointerEnter={(event) => { if (event.pointerType === "mouse" && active !== index) choose(index); }} onKeyDown={(event) => keyDown(event, index)}>
            <span className="showcase-tab-icon"><Icon name={step.icon} size={20} /></span><span className="showcase-tab-body"><span className="showcase-tab-title">{step.title} {index === 0 && <span className="showcase-ai-pill">AI</span>}</span><span className="showcase-description" aria-hidden={active !== index}><span>{step.description}</span></span></span><Icon name="arrowRight" size={17} className="showcase-tab-arrow" />
          </button>)}
        </div>
        <div className="showcase-actions"><Link href="/signup" className="showcase-start">Start free <Icon name="arrowRight" size={17} /></Link><a href="#features">Explore features</a><a href="#how-it-works">How it works</a></div>
      </div>
      <div className="showcase-stage">
        <div className="showcase-progress" aria-hidden="true">{steps.map((step, index) => <span key={step.title}><i key={`${index}-${cycle}`} className={index < active ? "complete" : index === active ? "current" : ""} style={{ animationPlayState: paused ? "paused" : "running" }} onAnimationEnd={() => { if (index === active && !paused) choose((active + 1) % steps.length); }} /></span>)}</div>
        <div className="showcase-stage-top"><span><i /> ANRA WORKSPACE</span><span>PRODUCT PREVIEW</span></div>
        {steps.map((step, index) => <div key={step.title} id={`showcase-panel-${index}`} role="tabpanel" aria-labelledby={`showcase-tab-${index}`} hidden={active !== index} className="showcase-panel">{active === index && <ProductPreview index={index} />}</div>)}
        <div className="showcase-stage-caption"><span>0{active + 1} / 04</span><span>{steps[active].label}</span><span>ILLUSTRATIVE PREVIEW</span></div>
      </div>
    </div>
  </section>;
}

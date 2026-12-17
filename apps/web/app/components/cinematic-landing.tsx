"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./brand";
import { Icon, type IconName } from "./ui-icon";
import { GuidedDemo } from "./guided-demo";

const Scene = dynamic(() => import("./cinematic-scene"), { ssr: false });
const headlinePhrases = ["Indian businesses", "growing brands", "busy teams", "every customer"];
const heroChips = ["Campaigns", "AI replies", "Lead capture", "Analytics", "Scheduling", "Opt-in tracking", "Human handoff", "Wallet"];
const statement = "Every conversation holds a possibility. Anra helps you reach the right people, answer with care, and turn more hellos into lasting growth.".split(" ");
const features: { title: string; label: string; copy: string; icon: IconName }[] = [
  { title: "Campaigns", label: "01 / Reach", copy: "Send thoughtful campaigns to the customers who want to hear from you.", icon: "megaphone" },
  { title: "AI agent", label: "02 / Respond", copy: "Give every question a helpful first response, grounded in your business knowledge.", icon: "sparkles" },
  { title: "Click-to-WhatsApp leads", label: "03 / Connect", copy: "See the ad behind the conversation and keep every new opportunity in view.", icon: "target" },
  { title: "Analytics", label: "04 / Learn", copy: "Follow campaign activity and see how conversations move your business forward.", icon: "chart" },
];

function Sculpture({ closing = false }: { closing?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const [capable, setCapable] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const media = matchMedia("(min-width: 901px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let inView = false;
    const update = () => { setCapable(media.matches); setActive(media.matches && inView && !document.hidden); };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, { threshold: .01 });
    if (container.current) observer.observe(container.current);
    media.addEventListener("change", update); document.addEventListener("visibilitychange", update); update();
    return () => { observer.disconnect(); media.removeEventListener("change", update); document.removeEventListener("visibilitychange", update); };
  }, []);
  return <div ref={container} className={`cin-sculpture ${closing ? "cin-sculpture-close" : ""}`} aria-hidden="true"><div className="cin-sculpture-fallback"><i /><i /><i /><i /><i /><i /></div>{capable && <Scene active={active} />}</div>;
}

function Loader() {
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { const timer = window.setTimeout(() => setDone(true), 0); return () => window.clearTimeout(timer); }
    const startFrame = requestAnimationFrame(() => setStarted(true));
    const started = performance.now(); let frame = 0; let timeout = 0;
    const tick = (time: number) => {
      const progress = Math.min((time - started) / 1050, 1); setCount(Math.round(progress * 100));
      if (progress < 1) frame = requestAnimationFrame(tick); else timeout = window.setTimeout(() => setDone(true), 180);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(startFrame); cancelAnimationFrame(frame); window.clearTimeout(timeout); };
  }, []);
  return <div className={`cin-loader ${started ? "is-started" : ""} ${done ? "is-done" : ""}`} aria-hidden="true"><div><Brand /><span>{String(count).padStart(2, "0")}%</span></div><div className="cin-loader-track"><i style={{ transform: `scaleX(${count / 100})` }} /></div></div>;
}

function HeroPreview({ playing, motionReady }: { playing: boolean; motionReady: boolean }) {
  const [delivered, setDelivered] = useState(12500);
  const elapsed = useRef(0);
  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now(); elapsed.current = (elapsed.current + Math.min(now - previous, 250)) % 10000; previous = now;
      setDelivered(Math.round(12500 * Math.min(1, Math.max(0, (elapsed.current - 5700) / 2600))));
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing]);
  return <div className="cin-live-preview" aria-label="Illustrative preview: a customer asks about services, the AI replies, a lead is captured, and a campaign is delivered.">
    <div className="cin-live-header"><span><i /> LIVE CONVERSATION</span><span>Illustrative preview</span></div>
    <div className="cin-live-messages" aria-hidden="true"><span className="cin-live-in"><span className="cin-live-type">Hi! Can you tell me more?</span></span><span className="cin-live-typing"><i /><i /><i /></span><span className="cin-live-out">Of course! I’d love to help. <Icon name="checkCheck" size={12} /></span></div>
    <div className="cin-live-meta" aria-hidden="true"><span className="cin-live-lead"><Icon name="target" size={13} /> Lead captured</span><span className="cin-live-delivered"><Icon name="checkCheck" size={14} /> Campaign delivered <strong>{(motionReady ? delivered : 12500).toLocaleString("en-IN")}</strong></span></div>
  </div>;
}

function HeroMarquees() {
  return <div className="cin-chip-marquees" aria-label={heroChips.join(", ")}>
    {[0, 1].map((row) => <div className={`cin-chip-row cin-chip-row-${row}`} key={row} aria-hidden="true"><div className="cin-chip-track">{[0, 1].map((copy) => <div className="cin-chip-group" key={copy}>{heroChips.map((chip) => <span key={chip}><i />{chip}</span>)}</div>)}</div></div>)}
  </div>;
}

function HeroGlassCards() {
  return <div className="cin-hero-glass" aria-hidden="true"><div><span><Icon name="target" size={15} /></span><strong>New lead<small>Ready to connect</small></strong><i /></div><div><span><Icon name="checkCheck" size={15} /></span><strong>Message read<small>Just now</small></strong><i /></div><div><span><Icon name="users" size={15} /></span><strong>Handoff requested<small>Your team is in the loop</small></strong><i /></div></div>;
}

function DashboardMock() {
  return <div className="cin-dashboard" aria-label="Illustrative Anra dashboard">
    <aside className="cin-mock-nav"><span className="cin-mock-logo"><Icon name="message" size={19} /></span><span className="selected"><Icon name="dashboard" size={16} /></span><span><Icon name="megaphone" size={16} /></span><span><Icon name="users" size={16} /></span><span><Icon name="chart" size={16} /></span></aside>
    <div className="cin-mock-main"><div className="cin-mock-top"><div><small>YOUR WORKSPACE</small><strong>Good morning, Asha <span>✳</span></strong><p>Here’s what’s happening with your conversations.</p></div><span className="cin-mock-user">A</span></div><div className="cin-mock-metrics"><div><small>Messages sent</small><strong>12,500</strong><span>↗ Campaign activity</span></div><div><small>AI replies</small><strong>1,840</strong><span>↗ Helpful conversations</span></div><div><small>New leads</small><strong>126</strong><span>↗ Ready to follow up</span></div></div><div className="cin-mock-bottom"><div className="cin-mock-chart"><strong>Campaign overview</strong><small>Last 7 days</small><div>{[25, 41, 34, 53, 46, 68, 59, 80, 72, 95].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div><span>MON <b>WED</b> FRI</span></div><div className="cin-mock-activity"><strong>Recent activity</strong><p><i /> New customer conversation <small>Just now</small></p><p><i /> Campaign delivered <small>8 min ago</small></p><p><i /> Lead captured <small>Today</small></p></div></div></div>
  </div>;
}

function MiniVisual({ index }: { index: number }) {
  if (index === 0) return <div className="cin-mini cin-mini-bars"><span>Campaign activity</span><div>{[35, 52, 43, 76, 64, 100, 82].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div><small>Delivered &nbsp; · &nbsp; Read</small></div>;
  if (index === 1) return <div className="cin-mini cin-mini-chat"><span>AI assistant <i /></span><p>Do you deliver to Pune?</p><p>Yes! We’d love to help you find the right option.</p><small>● ● ●</small></div>;
  if (index === 2) return <div className="cin-mini cin-mini-lead"><span className="cin-mini-pin"><Icon name="target" size={30} /></span><strong>New lead captured</strong><p>From your WhatsApp ad</p><small>READY TO CONNECT ↗</small></div>;
  return <div className="cin-mini cin-mini-stats"><span>YOUR CONVERSATIONS</span><strong><b data-count="1840">1,840</b></strong><p>AI replies, at a glance.</p><div><i /><i /><i /><i /><i /><i /><i /></div></div>;
}

export function CinematicLanding() {
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  const [heroMotion, setHeroMotion] = useState(false);
  const [heroPlaying, setHeroPlaying] = useState(false);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const update = () => { setHeroMotion(!preference.matches); setHeroPlaying(!preference.matches && visible && !document.hidden); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }, { threshold: .01 });
    if (hero.current) observer.observe(hero.current);
    preference.addEventListener("change", update); document.addEventListener("visibilitychange", update); update();
    return () => { observer.disconnect(); preference.removeEventListener("change", update); document.removeEventListener("visibilitychange", update); };
  }, []);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = matchMedia("(min-width: 901px) and (pointer: fine)").matches;
    const cleanups: (() => void)[] = [];
    const ctx = gsap.context(() => {
      const nav = document.querySelector<HTMLElement>(".cin-header");
      const updateNav = () => nav?.classList.toggle("scrolled", window.scrollY > 24);
      window.addEventListener("scroll", updateNav, { passive: true }); updateNav();
      cleanups.push(() => window.removeEventListener("scroll", updateNav));
      if (reduced) return;
      gsap.to(".cin-progress", { scaleX: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true } });
      const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick); cleanups.push(() => { gsap.ticker.remove(tick); lenis.destroy(); });
      gsap.utils.toArray<HTMLElement>(".cin-reveal-word").forEach((word) => gsap.fromTo(word, { opacity: .22 }, { opacity: 1, scrollTrigger: { trigger: word, start: "top 82%", end: "top 48%", scrub: true } }));
      gsap.utils.toArray<HTMLElement>(".cin-fade").forEach((item) => gsap.fromTo(item, { y: 25, opacity: 0 }, { y: 0, opacity: 1, duration: .65, scrollTrigger: { trigger: item, start: "top 88%", once: true } }));
      gsap.utils.toArray<HTMLElement>("[data-count]").forEach((element) => {
        const target = Number(element.dataset.count); const counter = { value: 0 };
        gsap.to(counter, { value: target, duration: 1.5, ease: "power2.out", onUpdate: () => { element.textContent = Math.round(counter.value).toLocaleString("en-IN"); }, scrollTrigger: { trigger: element, start: "top 85%", once: true } });
      });
      let direction = 1, speed = 28, position = 0;
      const marquee = document.querySelector<HTMLElement>(".cin-marquee-track");
      if (marquee) {
        ScrollTrigger.create({ trigger: ".cin-marquee", start: "top bottom", end: "bottom top", onUpdate: (self) => { direction = self.direction; speed = Math.min(180, 28 + Math.abs(self.getVelocity()) * .045); } });
        const moveMarquee = (_time: number, delta: number) => { position = gsap.utils.wrap(-50, 0, position - direction * speed * delta / 100000); gsap.set(marquee, { xPercent: position }); speed += (28 - speed) * .04; };
        gsap.ticker.add(moveMarquee); cleanups.push(() => gsap.ticker.remove(moveMarquee));
      }
      if (!desktop) return;
      ScrollTrigger.create({ trigger: ".cin-hero", start: "top top", end: "+=100%", pin: true });
      gsap.fromTo(".cin-product-card", { scale: .72 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".cin-product", start: "top top", end: "+=100%", scrub: true, pin: true } });
      gsap.utils.toArray<HTMLElement>("[data-speed]").forEach((element) => gsap.to(element, { yPercent: Number(element.dataset.speed) * -35, ease: "none", scrollTrigger: { trigger: ".cin-product", start: "top bottom", end: "bottom top", scrub: true } }));
      const track = document.querySelector<HTMLElement>(".cin-feature-track");
      if (track) gsap.to(track, { x: () => -(track.scrollWidth - window.innerWidth), ease: "none", scrollTrigger: { trigger: ".cin-features", start: "top top", end: () => `+=${track.scrollWidth - window.innerWidth}`, pin: true, scrub: 1, invalidateOnRefresh: true } });
      const dot = document.querySelector<HTMLElement>(".cin-cursor-dot"); const ring = document.querySelector<HTMLElement>(".cin-cursor-ring"); const glow = document.querySelector<HTMLElement>(".cin-glow");
      if (dot && ring && glow) {
        const rx = gsap.quickTo(ring, "x", { duration: .35, ease: "power3.out" }); const ry = gsap.quickTo(ring, "y", { duration: .35, ease: "power3.out" });
        const gx = gsap.quickTo(glow, "x", { duration: .5, ease: "power3.out" }); const gy = gsap.quickTo(glow, "y", { duration: .5, ease: "power3.out" });
        const move = (event: PointerEvent) => { gsap.set(dot, { x: event.clientX, y: event.clientY }); rx(event.clientX); ry(event.clientY); gx(event.clientX); gy(event.clientY); const target = event.target as Element; ring.classList.toggle("over-link", Boolean(target.closest("a,button"))); };
        window.addEventListener("pointermove", move, { passive: true }); cleanups.push(() => window.removeEventListener("pointermove", move));
      }
      gsap.utils.toArray<HTMLElement>("[data-magnetic], [data-cin-tilt]").forEach((element) => {
        const xTo = gsap.quickTo(element, "x", { duration: .35 }); const yTo = gsap.quickTo(element, "y", { duration: .35 }); const rotateXTo = gsap.quickTo(element, "rotateX", { duration: .45 }); const rotateYTo = gsap.quickTo(element, "rotateY", { duration: .45 });
        const move = (event: PointerEvent) => { const rect = element.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width - .5; const y = (event.clientY - rect.top) / rect.height - .5; if (element.hasAttribute("data-magnetic")) { xTo(x * 15); yTo(y * 12); } else { element.style.setProperty("--light-x", `${(x + .5) * 100}%`); element.style.setProperty("--light-y", `${(y + .5) * 100}%`); rotateYTo(x * 5); rotateXTo(-y * 5); } };
        const leave = () => { xTo(0); yTo(0); rotateXTo(0); rotateYTo(0); };
        element.addEventListener("pointermove", move); element.addEventListener("pointerleave", leave); cleanups.push(() => { element.removeEventListener("pointermove", move); element.removeEventListener("pointerleave", leave); });
      });
    }, root);
    return () => { cleanups.forEach((cleanup) => cleanup()); ctx.revert(); };
  }, []);

  return <div ref={root} className="cin-page living-page">
    <Loader /><a className="cin-skip" href="#cin-main">Skip to content</a><div className="cin-progress" aria-hidden="true" /><div className="cin-glow" aria-hidden="true" /><div className="cin-cursor-dot" aria-hidden="true" /><div className="cin-cursor-ring" aria-hidden="true" />
    <header className="cin-header"><div className="cin-header-inner"><Link href="/" aria-label="Anra home"><Brand /></Link><nav className={menu ? "cin-nav open" : "cin-nav"} aria-label="Main navigation"><a href="#features" onClick={() => setMenu(false)}>Features</a><a href="#how-it-works" onClick={() => setMenu(false)}>How it works</a><a href="#pricing" onClick={() => setMenu(false)}>Get started</a></nav><div className="cin-header-actions"><Link href="/login">Log in</Link><Link href="/signup" className="cin-nav-cta">Start free <Icon name="arrowUpRight" size={15} /></Link><button type="button" className="cin-menu" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? "close" : "menu"} /></button></div></div></header>
    <main id="cin-main">
      <section ref={hero} className={`cin-hero ${heroMotion ? "cin-hero-motion" : ""} ${heroPlaying ? "cin-hero-playing" : ""}`}><div className="cin-hero-orbit" aria-hidden="true" /><Sculpture /><HeroGlassCards /><div className="cin-hero-content"><p className="cin-eyebrow"><i /> THE CONVERSATION COMPANY</p><h1 aria-label="WhatsApp marketing and AI replies for Indian businesses">WhatsApp marketing and AI replies for <span className="cin-hero-phrases" aria-hidden="true">{headlinePhrases.map((phrase) => <span key={phrase}>{phrase}</span>)}</span></h1><p className="cin-hero-sub">More thoughtful conversations. More room to grow.</p><HeroPreview playing={heroPlaying} motionReady={heroMotion} /><div className="cin-hero-actions"><Link href="/signup" className="cin-button" data-magnetic>Start free <Icon name="arrowUpRight" size={18} /></Link><a href="#features" className="cin-text-link">Explore Anra <span>↗</span></a></div><HeroMarquees /></div><div className="cin-hero-bottom"><span>BUILT FOR INDIAN BUSINESSES</span><a href="#cin-story">SCROLL TO EXPLORE <span>↓</span></a><span>01 / 06</span></div></section>
      <section className="cin-statement" id="cin-story"><div className="cin-wrap"><p className="cin-eyebrow"><i /> MADE FOR REAL CONVERSATIONS</p><p className="cin-statement-text" aria-label={statement.join(" ")}>{statement.map((word, index) => <span className="cin-reveal-word" aria-hidden="true" key={`${word}-${index}`}>{word} </span>)}</p><div className="cin-statement-end"><span>LESS NOISE. MORE CONNECTION.</span><Icon name="arrowUpRight" size={20} /></div></div></section>
      <section className="cin-product" id="how-it-works"><div className="cin-product-inner"><div className="cin-product-heading cin-fade"><p className="cin-eyebrow"><i /> ONE SPACE, ENDLESS POSSIBILITY</p><h2>Meet your new<br /><em>conversation hub.</em></h2><p>Everything your team needs, right where the conversation begins.</p></div><div className="cin-product-card" data-cin-tilt><DashboardMock /><div className="cin-float cin-float-chat" data-speed="1.1"><span><Icon name="sparkles" size={16} /> AI ASSISTANT</span><p>Hi! I’d love to help you find the right fit.</p><small>Just now <Icon name="checkCheck" size={13} /></small></div><div className="cin-float cin-float-lead" data-speed="-.8"><span className="cin-float-icon"><Icon name="target" size={20} /></span><div><strong>New lead captured</strong><small>From a WhatsApp ad</small></div><i /></div></div><p className="cin-product-caption">ILLUSTRATIVE PRODUCT PREVIEW <span>↗</span></p></div></section>
      <GuidedDemo />
      <section className="cin-features" id="features"><div className="cin-feature-track">{features.map((feature, index) => <article key={feature.title} className={`cin-feature-panel cin-feature-${index}`}><div className="cin-feature-info"><span className="cin-feature-number">{feature.label}</span><span className="cin-feature-icon"><Icon name={feature.icon} size={25} /></span><h2>{feature.title}<span>.</span></h2><p>{feature.copy}</p><Link href="/signup">Explore {feature.title} <Icon name="arrowUpRight" size={16} /></Link></div><MiniVisual index={index} /><div className="cin-feature-index">0{index + 1} <span>/ 04</span></div></article>)}</div></section>
      <section className="cin-marquee" aria-label="Campaigns. AI replies. Leads. Analytics."><div className="cin-marquee-track" aria-hidden="true"><span>Campaigns. AI replies. Leads. Analytics. &nbsp;</span><span>Campaigns. AI replies. Leads. Analytics. &nbsp;</span></div></section>
      <section className="cin-closing" id="pricing"><Sculpture closing /><div className="cin-wrap cin-closing-content cin-fade"><p className="cin-eyebrow"><i /> READY WHEN YOU ARE</p><h2>Good things start<br /><em>with hello.</em></h2><p>Build better customer relationships, one conversation at a time.</p><div><Link className="cin-button" href="/signup" data-magnetic>Start free <Icon name="arrowUpRight" size={18} /></Link><Link className="cin-close-login" href="/login" data-magnetic>Log in <Icon name="arrowUpRight" size={16} /></Link></div></div></section>
    </main>
    <footer className="cin-footer"><div className="cin-wrap cin-footer-inner"><div><Link href="/" aria-label="Anra home"><Brand /></Link><p>Thoughtful conversations.<br />Brighter possibilities.</p></div><nav aria-label="Footer navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a><Link href="/login">Log in</Link><Link href="/signup">Start free</Link></nav><div className="cin-footer-meta"><span>© {new Date().getFullYear()} Anra Solutions Pvt Ltd</span><span>MADE FOR THE WAY YOU CONNECT ↗</span></div></div></footer>
  </div>;
}

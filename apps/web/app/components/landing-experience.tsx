"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./brand";
import { CountUp } from "./count-up";
import { Icon, type IconName } from "./ui-icon";
import { GuidedDemo } from "./guided-demo";

const LivingScene = dynamic(() => import("./living-scene"), { ssr: false });
const features: { icon: IconName; title: string; copy: string; number: string }[] = [
  { icon: "megaphone", title: "Campaigns", copy: "Reach the right people with personal messages and carefully timed campaigns.", number: "01" },
  { icon: "sparkles", title: "AI agent", copy: "Answer questions in your voice, guided by the knowledge you choose.", number: "02" },
  { icon: "target", title: "Click-to-WhatsApp leads", copy: "See which ads start conversations and keep the context close.", number: "03" },
  { icon: "chart", title: "Analytics", copy: "Turn delivery, reads and replies into a clearer picture of what works.", number: "04" },
];
const steps = [
  ["Connect your number", "Bring your WhatsApp Business account into your workspace."],
  ["Get to know your audience", "Import opted-in contacts and organise them with tags."],
  ["Let conversations grow", "Send a campaign and make every reply more helpful with AI."],
];

function SceneBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  const [canRender, setCanRender] = useState(false);
  const [active, setActive] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const parallax = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  useEffect(() => {
    const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 901px) and (pointer: fine)");
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const updateCapability = () => {
      const canvas = document.createElement("canvas");
      const gl = !motionPreference.matches && desktop.matches ? canvas.getContext("webgl2") || canvas.getContext("webgl") : null;
      const available = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      setCanRender(available && (navigator.hardwareConcurrency || 8) > 4 && (memory === undefined || memory > 4));
    };
    updateCapability();
    motionPreference.addEventListener("change", updateCapability);
    desktop.addEventListener("change", updateCapability);
    let inView = false;
    const updateActive = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; updateActive(); }, { threshold: 0.01 });
    if (ref.current) observer.observe(ref.current);
    document.addEventListener("visibilitychange", updateActive);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", updateActive); motionPreference.removeEventListener("change", updateCapability); desktop.removeEventListener("change", updateCapability); };
  }, []);
  return <div ref={ref} className="living-scene" aria-hidden="true"><motion.div className="scene-parallax" style={{ y: reduced ? 0 : parallax }}><div className="scene-fallback"><i /><i /><i /><i /></div>{canRender && <LivingScene active={active} />}</motion.div></div>;
}

function ChatDemo() {
  const [tick, setTick] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.05 });
    if (container.current) observer.observe(container.current);
    const timer = window.setInterval(() => { if (visible && !document.hidden) setTick((value) => (value + 1) % 100); }, 120);
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [reduced]);
  const delivered = reduced ? 1248 : Math.round(1248 * Math.min(1, tick / 28));
  const read = reduced ? 946 : Math.round(946 * Math.min(1, tick / 38));
  return (
    <div className="hero-demo" ref={container} aria-label="Illustrative preview of a WhatsApp conversation and campaign activity">
      <div className="orbit orbit-one" /><div className="orbit orbit-two" />
      <div className="demo-phone">
        <div className="demo-phone-top"><span className="demo-avatar"><Icon name="sparkles" size={19} /></span><div><strong>Anra assistant</strong><small><i /> Always ready to help</small></div><Icon name="phone" size={17} /></div>
        <div className="demo-conversation" aria-hidden="true">
          <span className="demo-date">TODAY</span>
          <div className="chat-line incoming"><TypedText text="Hi! Can you tell me more about your services?" delay={0.7} /><small>10:24</small></div>
          <div className="typing-indicator"><i /><i /><i /></div>
          <div className="chat-line outgoing"><TypedText text="Of course! I’d love to help you find the right fit." delay={2.4} /><small>10:24 <Icon name="checkCheck" size={12} /></small></div>
          <div className="chat-line incoming last"><TypedText text="That sounds great ✨" delay={4.1} /><small>10:25</small></div>
        </div>
        <div className="demo-input"><Icon name="smile" size={16} /> <span>Message</span><Icon name="send" size={16} /></div>
      </div>
      <div className="floating-card campaign-card"><div className="floating-label"><span><Icon name="megaphone" size={16} /></span> Campaign update <i /></div><div className="campaign-stats"><div><strong>{delivered.toLocaleString("en-IN")}</strong><small>Delivered</small></div><div><strong>{read.toLocaleString("en-IN")}</strong><small>Read</small></div></div><div className="mini-bars" aria-hidden="true">{[32, 50, 38, 70, 56, 84, 68, 100].map((height, i) => <i key={i} style={{ height: `${height}%` }} />)}</div><small className="demo-caption">Illustrative activity</small></div>
      <div className="floating-card lead-card"><span className="lead-icon"><Icon name="target" size={19} /></span><div><strong>New lead captured</strong><small>From a WhatsApp ad</small></div><span className="lead-dot" /></div>
    </div>
  );
}

function TypedText({ text, delay }: { text: string; delay: number }) {
  return <span>{Array.from(text).map((letter, i) => <span className="typed-letter" key={i} style={{ animationDelay: `${delay + i * 0.025}s` }}>{letter === " " ? "\u00a0" : letter}</span>)}</span>;
}

function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={reduced ? false : { opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.65, ease: "easeOut" }}>{children}</motion.div>;
}

function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const progress = useSpring(scrollYProgress, { stiffness: 70, damping: 25 });
  const reduced = useReducedMotion();
  return <section className="how-section" id="how-it-works" ref={ref}><div className="living-wrap"><Reveal><p className="living-kicker">A better way to connect</p><h2>From hello to <em>what’s next.</em></h2><p className="section-copy">A few simple steps bring your conversations, campaigns and customer context together.</p></Reveal><div className="how-grid"><div className="how-line"><motion.span style={{ scaleX: reduced ? 1 : progress }} /></div>{steps.map(([title, copy], i) => <Reveal key={title} className="how-step"><span className="step-number">0{i + 1}</span><h3>{title}</h3><p>{copy}</p></Reveal>)}</div></div></section>;
}

export function LandingExperience() {
  const reduced = useReducedMotion();
  const [menu, setMenu] = useState(false);
  const [topic, setTopic] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (topic) dialog.current?.showModal(); }, [topic]);
  return (
    <div className="living-page">
      <a className="skip" href="#main">Skip to content</a>
      <header className="living-header"><div className="living-wrap living-nav"><Link href="/" aria-label="Anra home"><Brand /></Link><nav className={menu ? "living-links open" : "living-links"} aria-label="Main navigation"><a href="#features" onClick={() => setMenu(false)}>Features</a><a href="#how-it-works" onClick={() => setMenu(false)}>How it works</a><a href="#pricing" onClick={() => setMenu(false)}>Pricing</a></nav><div className="living-actions"><Link href="/login" className="login-link">Log in</Link><Link href="/signup" className="btn living-nav-btn">Start free <Icon name="arrowUpRight" size={16} /></Link><button className="living-menu" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? "close" : "menu"} /></button></div></div></header>
      <main id="main">
        <section className="living-hero"><SceneBackdrop /><div className="living-wrap hero-content"><div className="hero-message"><div className="hero-pill"><span /> WHATSAPP, MADE MORE HUMAN</div><h1 aria-label="Every chat, more growth">{[["Every", "chat,"], ["more", "growth."]].map((line, i) => <span className="hero-heading-line" key={line.join(" ")}>{line.map((word, j) => <motion.span key={word} aria-hidden="true" initial={reduced ? false : { y: "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12 + (i * 2 + j) * 0.1, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}>{word}{j < line.length - 1 ? "\u00a0" : ""}</motion.span>)}</span>)}</h1><p>WhatsApp marketing and AI replies for Indian businesses. Turn every hello into a better customer relationship.</p><div className="hero-cta"><Link href="/signup" className="btn living-primary">Start free <Icon name="arrowUpRight" size={18} /></Link><a href="#features" className="hero-text-link">Explore Anra <span>↗</span></a></div><div className="hero-reassure"><Icon name="check" size={15} /> Built for the conversations that matter</div></div><ChatDemo /></div><a className="hero-scroll" href="#features"><span /> SCROLL TO EXPLORE</a><div className="hero-index">01 / 04 &nbsp; THE ANRA EXPERIENCE</div></section>
        <div className="living-trust"><div className="living-wrap"><span><Icon name="message" size={17} /> Built for WhatsApp conversations</span><span><Icon name="shield" size={17} /> Workspace-focused by design</span><span><Icon name="sparkles" size={17} /> Made for growing businesses</span></div></div>
        <section className="living-section living-wrap" id="features"><Reveal className="section-intro-new"><div><p className="living-kicker">The Anra workspace</p><h2>Everything flows<br /><em>from a conversation.</em></h2></div><p>One place to reach people, answer thoughtfully, and see the opportunities behind every message.</p></Reveal><div className="living-feature-grid">{features.map((feature, i) => <motion.article key={feature.title} initial={reduced ? false : { opacity: 0, y: 25 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ delay: i * 0.09, duration: 0.55 }}><div className="living-feature" data-tilt><div className="feature-head"><span className="feature-icon"><Icon name={feature.icon} size={25} /></span><span className="feature-number">{feature.number} / 04</span></div><div className="feature-graphic" aria-hidden="true"><i /><i /><i /><span><Icon name={feature.icon} size={30} /></span></div><h3>{feature.title}</h3><p>{feature.copy}</p><a href="#how-it-works" className="feature-link" aria-label={`Learn how ${feature.title} works`}>Discover <Icon name="arrowUpRight" size={16} /></a></div></motion.article>)}</div></section>
        <GuidedDemo />
        <HowItWorks />
        <section className="living-proof living-wrap"><Reveal><div><p className="living-kicker">A little momentum</p><h2>Small moments.<br /><em>Meaningful growth.</em></h2><p>See the picture come together in a workspace designed around real conversations.</p><small>Illustrative activity, not customer results.</small></div><div className="proof-stats"><div><strong><CountUp value={12500} /></strong><span>messages delivered</span></div><div><strong><CountUp value={86} suffix="%" /></strong><span>read rate</span></div><div><strong><CountUp value={1840} /></strong><span>AI replies</span></div></div></Reveal></section>
        <section className="living-section pricing-section" id="pricing"><div className="living-wrap"><Reveal className="pricing-heading"><p className="living-kicker">Room to grow</p><h2>A plan for <em>your pace.</em></h2><p>Simple options for every stage of your journey.</p></Reveal><div className="pricing-grid">{[["Starter", "Start meaningful conversations."], ["Growth", "Bring your audience and team together."], ["Enterprise", "Coordinate conversations at scale."]].map(([name, copy], i) => <Reveal key={name}><article className={`price-card ${i === 1 ? "featured" : ""}`} data-tilt><span>0{i + 1} / {name}</span><h3>{name}</h3><p>{copy}</p><strong>Pricing to be confirmed</strong><Link href="/signup">Get started <Icon name="arrowUpRight" size={16} /></Link></article></Reveal>)}</div></div></section>
        <section className="cta-section"><div className="living-wrap cta-inner"><Reveal><p className="living-kicker">Ready when you are</p><h2>Let’s make every<br /><em>hello count.</em></h2><p>Build stronger customer relationships, one conversation at a time.</p><Link href="/signup" className="btn living-primary">Start free <Icon name="arrowUpRight" size={18} /></Link></Reveal><div className="cta-orb" aria-hidden="true"><Icon name="message" size={100} /></div></div></section>
      </main>
      <footer className="living-footer"><div className="living-wrap footer-content"><div><Link href="/" aria-label="Anra home"><Brand /></Link><p>Thoughtful conversations.<br />Brighter possibilities.</p></div><nav aria-label="Footer navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a><Link href="/login">Log in</Link></nav><div className="footer-meta"><span>© {new Date().getFullYear()} Anra Solutions Pvt Ltd</span><div>{["Privacy", "Terms", "Contact"].map((name) => <button key={name} onClick={() => setTopic(name)}>{name}</button>)}</div></div></div><dialog ref={dialog} className="panel living-dialog" onClose={() => setTopic("")} aria-labelledby="legal-title"><h2 id="legal-title">{topic}</h2><p>Details will be available here before launch.</p><form method="dialog"><button className="btn">Close</button></form></dialog></footer>
    </div>
  );
}

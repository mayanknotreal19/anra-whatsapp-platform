"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useInView } from "framer-motion";
import { Icon, type IconName } from "./ui-icon";
import { Brand } from "./brand";
import { CountUp } from "./count-up";
import { GuidedDemo } from "./guided-demo";

const features: [IconName, string, string][] = [
  [
    "megaphone",
    "Campaigns",
    "Pick an opted-in audience, personalise your message and schedule it for the right time.",
  ],
  [
    "sparkles",
    "AI agent",
    "Give your assistant business details and FAQs so customers get answers in your voice.",
  ],
  [
    "target",
    "Click-to-WhatsApp leads",
    "See which ads started conversations and keep each lead connected to its source.",
  ],
  ["chart", "Analytics", "Follow delivery, reads and replies to see how your campaigns perform."],
];
const steps = [
  ["Connect your number", "Link your WhatsApp Business account to your Anra workspace."],
  ["Build your audience", "Import opted-in contacts and group them with tags."],
  ["Start a conversation", "Schedule a campaign and set up AI replies for follow-up questions."],
];
const plans = [
  ["Starter", "For a business starting its first campaigns."],
  ["Growth", "For growing teams managing leads and replies."],
  ["Enterprise", "For companies coordinating larger operations."],
];

function RevealGroup({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { once: true, amount: 0.12 });
  return (
    <div ref={ref} className={className + " reveal-group" + (visible ? " shown" : "")}>
      {children}
    </div>
  );
}

function Footer() {
  const ref = useRef<HTMLDialogElement>(null);
  const [topic, setTopic] = useState("");
  useEffect(() => {
    if (topic) ref.current?.showModal();
  }, [topic]);
  return (
    <footer className="site-footer wrap">
      <div>
        <Brand />
        <p>Anra Solutions Pvt Ltd</p>
      </div>
      <nav aria-label="Company information">
        {["Privacy", "Terms", "Contact"].map((title) => (
          <button key={title} onClick={() => setTopic(title)}>
            {title}
          </button>
        ))}
      </nav>
      <dialog
        ref={ref}
        className="footer-dialog panel"
        aria-labelledby="footer-heading"
        onClose={() => setTopic("")}
      >
        <h2 id="footer-heading">{topic}</h2>
        <p>Details will be available here before launch.</p>
        <form method="dialog">
          <button className="btn secondary">Close</button>
        </form>
      </dialog>
    </footer>
  );
}

export default function LandingSections() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <>
      <GuidedDemo />
      <section className="site-section wrap" id="features">
        <div className="section-intro">
          <p className="eyebrow">Features</p>
          <h2>From first click to follow-up</h2>
        </div>
        <RevealGroup className="feature-grid">
          {features.map(([icon, title, copy]) => (
            <article key={title} className="feature-item">
              <div className="panel">
                <span>
                  <Icon name={icon} size={25} />
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </RevealGroup>
      </section>
      <section className="steps-section" id="how-it-works">
        <div className="wrap site-section">
          <div className="section-intro">
            <p className="eyebrow">How it works</p>
            <h2>Your first campaign in three steps</h2>
          </div>
          <RevealGroup className="steps-grid">
            {steps.map(([title, copy], index) => (
              <article key={title}>
                <span>0{index + 1}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </RevealGroup>
          <div className="sample-stats">
            <div>
              <Icon name="activity" size={26} />
              <h3>Sample activity</h3>
              <small>Illustrative numbers only</small>
            </div>
            <div>
              <strong>
                <CountUp value={12500} />
              </strong>
              Messages delivered
            </div>
            <div>
              <strong>
                <CountUp value={86} />%
              </strong>
              Read rate
            </div>
            <div>
              <strong>
                <CountUp value={1840} />
              </strong>
              AI replies
            </div>
          </div>
        </div>
      </section>
      <section id="pricing" className="site-section wrap">
        <div className="section-intro">
          <p className="eyebrow">Pricing</p>
          <h2>Plans for every stage</h2>
        </div>
        <RevealGroup className="price-grid">
          {plans.map(([title, copy]) => (
            <article key={title} className="panel">
              <h3>{title}</h3>
              <p>{copy}</p>
              <strong>To be confirmed</strong>
            </article>
          ))}
        </RevealGroup>
      </section>
      <section className="closing wrap">
        <h2>Bring your conversations together</h2>
        <Link className="btn" href="/signup">
          Start free <Icon name="arrowRight" />
        </Link>
      </section>
      <Footer />
    </>
  );
}

"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { Brand } from "./brand";
import { Icon } from "./ui-icon";

const links = [
  ["features", "Features"],
  ["how-it-works", "How it works"],
  ["pricing", "Pricing"],
];
const Sections = dynamic(() => import("./landing-sections"));
export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) navigation.current?.querySelector("a")?.focus();
  }, [open]);
  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 10);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  return (
    <header
      className={"site-header" + (scrolled ? " is-scrolled" : "")}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="wrap nav-wrap">
        <Link href="/" aria-label="Anra home" onClick={() => setOpen(false)}>
          <Brand />
        </Link>
        <nav id="site-links" ref={navigation} aria-label="On this page" className={open ? "expanded" : ""}>
          {links.map(([id, label]) => (
            <a key={id} href={"#" + id} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="nav-cta">
          <Link href="/login">Log in</Link>
          <Link href="/signup" className="btn">
            Start free <Icon name="arrowUpRight" size={17} />
          </Link>
          <button
            className="menu-toggle"
            ref={toggle}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-controls="site-links"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
    </header>
  );
}
export function LowerPage() {
  const strip = useRef<HTMLDivElement>(null);
  const visible = useInView(strip, { once: true, amount: 0.1 });
  const show = useInView(strip, { once: true, margin: "0px 0px 420px 0px" });
  const [hash, setHash] = useState("");
  useEffect(() => {
    const checkHash = () => setHash(location.hash);
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);
  return (
    <>
      <div className={"trust-strip" + (visible ? " visible" : "")} ref={strip}>
        <div className="wrap">
          <div>
            <Icon name="badge" size={25} />
            Official WhatsApp Business API
          </div>
          <div>
            <span className="flag" aria-hidden="true" />
            Built in India
          </div>
          <div>
            <Icon name="shield" size={24} />
            Your data stays in your workspace
          </div>
        </div>
      </div>
      {(show || hash) && <Sections />}
    </>
  );
}

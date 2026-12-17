import React, { useState, useRef, useCallback, useEffect } from 'react';
import OceanCanvas from './OceanCanvas';
import PaperModal from './PaperModal';
import Home from '../home/Home';
import About from '../about/About';
import PortfolioBlock from '../portfolio/PortfolioBlock';

import boatDogImg from '../../img/beach/boat-dog.png';
import conchShellImg from '../../img/beach/conch-shell.png';
import sandcastleImg from '../../img/beach/sandcastle.png';

import './BeachScene.scss';

// Only Proyectos shows a visible modal header title; Home & About already have their own headings
const SECTION_TITLES = {
  home: '',
  about: '',
  projects: 'Proyectos',
};

const SECTION_ARIA_LABELS = {
  home: 'Guadalupe Martínez',
  about: 'Sobre mí',
  projects: 'Proyectos',
};

export default function BeachScene() {
  const [activeSection, setActiveSection] = useState(null);
  const [crabRunId, setCrabRunId] = useState(0);
  const [crabPlaying, setCrabPlaying] = useState(false);
  const crabTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (crabTimerRef.current) window.clearTimeout(crabTimerRef.current);
    };
  }, []);

  const triggerCrabPeek = useCallback(() => {
    if (crabPlaying) return;
    setCrabRunId((id) => id + 1);
    setCrabPlaying(true);
    if (crabTimerRef.current) window.clearTimeout(crabTimerRef.current);
    crabTimerRef.current = window.setTimeout(() => {
      setCrabPlaying(false);
    }, 1900);
  }, [crabPlaying]);

  const currentTitle = activeSection ? SECTION_TITLES[activeSection] : '';
  const currentAriaLabel = activeSection ? SECTION_ARIA_LABELS[activeSection] : '';

  return (
    <main className="beachStage">
      {/* Living painterly sunset diagonal ocean & golden-apricot sandy beach */}
      <OceanCanvas />

      {/* Subtle title over the upper-left sunset ocean */}
      <header className={`beachHeader ${activeSection ? 'dimmed' : ''}`}>
        <h1 className="beachName">Guadalupe Martínez</h1>
        <p className="beachSubtitle">
          Comunicación • Gestión de proyectos y servicios • Integración de diseños funcionales y técnicos
        </p>
      </header>

      {/* Three interactive elements receding along the diagonal sunset shoreline */}
      <section
        className="shoreItemsLayer"
        aria-label="Navegación interactiva en la playa"
      >
        {/* 1. Center-midground: Boat + Ramona (wags arched tail faster on hover) -> Sobre mí */}
        <button
          type="button"
          className="beachItemBtn boatItem"
          onClick={() => setActiveSection('about')}
          aria-label="Sobre mí"
        >
          <span className="itemVisualWrap">
            <span className="sunsetShadow" aria-hidden="true" />
            <img
              src={boatDogImg}
              alt="Balsa de madera semienterrada en la arena con perrita negra mirando al horizonte"
              className="itemArtwork"
            />
            {/* Ramona's arched, slightly furry black tail tapering to a soft peak with delicate warm-white tip */}
            <svg
              className="dogTailSvg"
              viewBox="0 0 100 135"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ramonaArchedFur" x1="0" y1="0" x2="1" y2="0.85">
                  <stop offset="0%" stopColor="#5C4944" />
                  <stop offset="26%" stopColor="#342E32" />
                  <stop offset="72%" stopColor="#262025" />
                  <stop offset="100%" stopColor="#1B161B" />
                </linearGradient>
                <linearGradient id="ramonaTailRim" x1="0" y1="0" x2="1" y2="0.5">
                  <stop offset="0%" stopColor="#F8C494" stopOpacity="0.85" />
                  <stop offset="52%" stopColor="#DF9A74" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#342E32" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ramonaWhiteTip" x1="0.4" y1="0" x2="0.5" y2="1">
                  <stop offset="0%" stopColor="#FFF4E6" stopOpacity="0.96" />
                  <stop offset="55%" stopColor="#EAD7C5" stopOpacity="0.78" />
                  <stop offset="100%" stopColor="#342E32" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Soft base blending seamlessly into Ramona's lower back */}
              <ellipse cx="36" cy="118" rx="13" ry="11" fill="#251F24" />
              {/* Clean smooth arched tail curving upward to a soft point (no furry spikes) */}
              <path
                d="M25 120
                   C19 95, 22 65, 34 38
                   C42 20, 54 11, 67 8
                   C62 24, 57 44, 53 68
                   C50 86, 48 104, 46 119
                   C43 128, 28 128, 25 120 Z"
                fill="url(#ramonaArchedFur)"
              />
              {/* Warm sunset peach rim highlight along upper-left arch */}
              <path
                d="M28 112 C23 89, 26 63, 37 38 C43 24, 52 16, 61 12 C51 20, 44 31, 39 44 C31 66, 29 90, 32 112 Z"
                fill="url(#ramonaTailRim)"
              />
              {/* Subtle warm-white fur tip at the very peak of the arched tail */}
              <path
                d="M54 17 C59 12, 64 9, 68 8 C66 13, 63 18, 60 23 C57 22, 55 20, 54 17 Z"
                fill="url(#ramonaWhiteTip)"
              />
            </svg>
          </span>
        </button>

        {/* 2. Foreground lower-left: Conch Shell (hermit crab peeks out, snaps pincer & hides on hover) -> Guadalupe Martínez (Inicio) */}
        <button
          type="button"
          className="beachItemBtn shellItem"
          onClick={() => setActiveSection('home')}
          onMouseEnter={triggerCrabPeek}
          onFocus={triggerCrabPeek}
          aria-label="Guadalupe Martínez"
        >
          <span className="itemVisualWrap">
            <span className="sunsetShadow" aria-hidden="true" />
            <img
              src={conchShellImg}
              alt="Concha caracol en la arena al atardecer"
              className="itemArtwork"
            />
            {/* Hermit crab peeking out of the conch opening, snapping its claw, and hiding back inside */}
            <span
              key={crabRunId}
              className={`crabStage ${crabPlaying ? 'crabActive' : ''}`}
              aria-hidden="true"
            >
              <svg className="crabSvg" viewBox="0 0 110 90">
                <defs>
                  <linearGradient id="crabBodyGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFAF87" />
                    <stop offset="45%" stopColor="#E66F55" />
                    <stop offset="100%" stopColor="#A9473E" />
                  </linearGradient>
                  <linearGradient id="crabClawGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFC09C" />
                    <stop offset="50%" stopColor="#EA7356" />
                    <stop offset="100%" stopColor="#B84B40" />
                  </linearGradient>
                </defs>

                {/* Little crab legs peeking underneath */}
                <g stroke="#C95A47" strokeWidth="4.2" strokeLinecap="round" fill="none">
                  <path d="M56 62 Q46 72 38 77" />
                  <path d="M65 65 Q58 76 52 82" />
                  <path d="M74 62 Q76 74 73 81" />
                </g>

                {/* Cute rounded crab carapace/head */}
                <ellipse cx="67" cy="54" rx="20" ry="15" fill="url(#crabBodyGrad)" />
                {/* Warm sunset peach highlight on carapace */}
                <ellipse
                  cx="61"
                  cy="47"
                  rx="10"
                  ry="5"
                  fill="#FFD4B4"
                  fillOpacity="0.55"
                  transform="rotate(-14 61 47)"
                />

                {/* Adorable eye stalks & glossy dark eyes */}
                <g>
                  <path
                    d="M57 42 Q53 31 50 26"
                    stroke="#DE6D55"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M68 41 Q67 30 68 24"
                    stroke="#DE6D55"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <circle cx="49.5" cy="24.5" r="4.3" fill="#2A1E24" />
                  <circle cx="48.2" cy="23.2" r="1.4" fill="#FFF4E8" />
                  <circle cx="68" cy="22.5" r="4.3" fill="#2A1E24" />
                  <circle cx="66.8" cy="21.2" r="1.4" fill="#FFF4E8" />
                </g>

                {/* Animated front pincer arm & snapping claw (pinzazo!) */}
                <g className="crabArm">
                  {/* Arm connecting body to claw */}
                  <path
                    d="M52 55 Q42 54 34 46"
                    stroke="#DC6952"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Upper pincer jaw */}
                  <path
                    className="crabClawTop"
                    d="M35 45 C26 32, 12 31, 6 39 C12 42, 22 44, 33 46 Z"
                    fill="url(#crabClawGrad)"
                  />
                  {/* Lower pincer jaw */}
                  <path
                    className="crabClawBottom"
                    d="M35 47 C26 57, 13 58, 7 50 C14 48, 23 47, 34 47 Z"
                    fill="#C95847"
                  />
                </g>
              </svg>
            </span>
          </span>
        </button>

        {/* 3. Background-mid upper-right: Sandcastle (flag flutters in breeze on hover) -> Proyectos */}
        <button
          type="button"
          className="beachItemBtn castleItem"
          onClick={() => setActiveSection('projects')}
          aria-label="Proyectos"
        >
          <span className="itemVisualWrap">
            <span className="sunsetShadow" aria-hidden="true" />
            <img
              src={sandcastleImg}
              alt="Castillo de arena con pala al atardecer"
              className="itemArtwork"
            />
            {/* Painterly coral swallowtail pennant flag that waves in the breeze on hover */}
            <svg
              className="castleFlagSvg"
              viewBox="0 0 160 100"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sunsetFlagGrad" x1="0" y1="0" x2="1" y2="0.7">
                  <stop offset="0%" stopColor="#F5A684" />
                  <stop offset="42%" stopColor="#E47E66" />
                  <stop offset="72%" stopColor="#C86355" />
                  <stop offset="100%" stopColor="#E88B72" />
                </linearGradient>
                <linearGradient id="flagShineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#FFD9BE" stopOpacity="0" />
                  <stop offset="50%" stopColor="#FFE1C8" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#FFD9BE" stopOpacity="0" />
                </linearGradient>
                <clipPath id="flagClip">
                  <path d="M4 12 C34 2, 56 14, 78 28 C102 42, 128 42, 152 34 C140 48, 134 54, 124 60 C135 64, 144 66, 153 64 C124 84, 92 88, 66 74 C44 62, 22 64, 4 72 Z" />
                </clipPath>
              </defs>
              <g className="flagFabric">
                {/* Main flag body anchored to mast */}
                <path
                  d="M4 12 C34 2, 56 14, 78 28 C102 42, 128 42, 152 34 C140 48, 134 54, 124 60 C135 64, 144 66, 153 64 C124 84, 92 88, 66 74 C44 62, 22 64, 4 72 Z"
                  fill="url(#sunsetFlagGrad)"
                />
                {/* Forked swallowtail outer half with secondary ripple lag */}
                <path
                  className="flagTailTip"
                  d="M72 26 C98 40, 126 41, 152 34 C140 48, 134 54, 124 60 C135 64, 144 66, 153 64 C124 84, 92 88, 68 74 Z"
                  fill="url(#sunsetFlagGrad)"
                />
                {/* Moving sunset highlight wave along cloth folds on hover */}
                <g clipPath="url(#flagClip)">
                  <rect
                    className="flagFoldShine"
                    x="18"
                    y="0"
                    width="46"
                    height="100"
                    fill="url(#flagShineGrad)"
                    opacity="0.18"
                  />
                </g>
              </g>
            </svg>
          </span>
        </button>
      </section>

      {/* Unifying sunset golden-hour lighting glaze from the unseen upper-left horizon */}
      <div className="sunsetAtmosphere" aria-hidden="true" />
      <div className="sunsetWarmGlow" aria-hidden="true" />

      {/* Uncrumpling / Crumpling White Paper Modal with original portfolio views */}
      <PaperModal
        isOpen={Boolean(activeSection)}
        title={currentTitle}
        ariaLabel={currentAriaLabel}
        onClose={() => setActiveSection(null)}
      >
        {activeSection === 'home' && <Home />}
        {activeSection === 'about' && <About darkMode={false} />}
        {activeSection === 'projects' && <PortfolioBlock darkMode={false} />}
      </PaperModal>
    </main>
  );
}

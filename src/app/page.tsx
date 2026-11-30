'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Download,
  HelpCircle,
  Library,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LibraryProvider } from '@/context/LibraryContext';

import { LoginScreen, type LoginMode } from '@/components/repository/LoginScreen';
import { AdminDashboard } from '@/components/repository/AdminDashboard';
import { InstructorDashboard } from '@/components/repository/InstructorDashboard';
import { StudentLibrary } from '@/components/repository/StudentLibrary';
import RepositoryFooter from '@/components/repository/RepositoryFooter';
import { ForceChangePasswordModal } from '@/components/repository/ForceChangePasswordModal';

/* -------------------------------------------------------------------------- */
/*                         LOCAL DESIGN SYSTEM                                */
/* -------------------------------------------------------------------------- */

const styles = `
.asit-library-page,
.asit-library-page *,
.asit-login-page,
.asit-login-page * {
  box-sizing: border-box;
}

.asit-library-page {
  --college-navy: #0F294A;
  --college-navy-light: #18395f;
  --college-blue: #2678C8;
  --college-blue-soft: #EAF3FC;
  --college-text: #26364B;
  --college-muted: #718096;
  --college-line: #E5EAF0;
  --college-background: #F7F9FC;
  --college-white: #FFFFFF;

  min-height: 100vh;
  color: var(--college-text);
  background: var(--college-background);
  font-family: Arial, Helvetica, sans-serif;
  font-size: 14px;
  -webkit-font-smoothing: antialiased;
}

.asit-library-page button,
.asit-login-page button {
  font-family: inherit;
}

.asit-library-page ::selection {
  color: #FFFFFF;
  background: var(--college-blue);
}

.asit-library-page button:focus-visible,
.asit-library-page a:focus-visible,
.asit-login-page button:focus-visible {
  outline: 3px solid var(--college-blue);
  outline-offset: 3px;
}

.asit-container {
  width: min(1120px, calc(100% - 48px));
  margin: 0 auto;
}

/* Header */

.asit-header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: 124px;
  background: rgba(255, 255, 255, 0.97);
  border-bottom: 1px solid var(--college-line);
  box-shadow: 0 1px 0 rgba(15, 41, 74, 0.02);
  transition: height 260ms ease, box-shadow 260ms ease, background 260ms ease;
  backdrop-filter: blur(12px);
}

.asit-header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.asit-brand {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.asit-brand-logo {
  width: 76px;
  height: 76px;
  object-fit: contain;
  flex-shrink: 0;
}

.asit-brand-mark {
  width: 76px;
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #FFFFFF;
  background: var(--college-navy);
  border-radius: 6px;
}

.asit-brand-copy {
  min-width: 0;
}

.asit-brand-name {
  display: block;
  color: var(--college-navy);
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.6px;
  transition: font-size 260ms ease;
}

.asit-brand-description {
  display: block;
  margin-top: 4px;
  color: #8490A0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  transition: font-size 260ms ease, opacity 200ms ease;
}

.asit-header.is-compact {
  height: 76px;
  box-shadow: 0 5px 18px rgba(15, 41, 74, 0.09);
}

.asit-header.is-compact .asit-brand-logo,
.asit-header.is-compact .asit-brand-mark {
  width: 43px;
  height: 43px;
}

.asit-header.is-compact .asit-brand-name {
  font-size: 15px;
}

.asit-header.is-compact .asit-brand-description {
  font-size: 9px;
  letter-spacing: 0.7px;
}

.asit-header-actions {
  display: flex;
  align-items: center;
  gap: 20px;
}

.asit-help-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 0;
  color: #637188;
  border: 0;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
}

.asit-help-link:hover {
  color: var(--college-navy);
}

/* Buttons */

.asit-signin-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 43px;
  padding: 0 19px;
  color: #FFFFFF;
  background: var(--college-blue);
  border: 1px solid var(--college-blue);
  border-radius: 4px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 6px 16px rgba(38, 120, 200, 0.22);
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}

.asit-signin-button:hover {
  background: #1B67AD;
  border-color: #1B67AD;
  transform: translateY(-1px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 10px 22px rgba(38, 120, 200, 0.28);
}

.asit-signin-button:active {
  background: #165994;
}

.asit-signin-button svg {
  flex-shrink: 0;
}

.asit-signin-button-large {
  min-height: 47px;
  padding: 0 22px;
}

/* Hero */

.asit-hero {
  padding: 66px 0 69px;
  background: var(--college-white);
}

.asit-hero-layout {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  align-items: center;
  gap: 58px;
}

.asit-hero-copy {
  max-width: 490px;
}

.asit-members-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 21px;
  color: var(--college-blue);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.15px;
  text-transform: uppercase;
}

.asit-members-label svg {
  color: var(--college-blue);
}

.asit-hero-title {
  margin: 0;
  color: var(--college-navy);
  font-size: clamp(38px, 4.8vw, 56px);
  font-weight: 700;
  letter-spacing: -2.2px;
  line-height: 1.08;
}

.asit-hero-title span {
  color: var(--college-blue);
}

.asit-hero-description {
  max-width: 440px;
  margin: 22px 0 28px;
  color: var(--college-muted);
  font-size: 15px;
  line-height: 1.85;
}

.asit-hero-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 17px;
}

.asit-access-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 0;
  color: var(--college-navy);
  background: transparent;
  border: 0;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.asit-access-link:hover {
  color: var(--college-blue);
}

.asit-members-note {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 29px;
  color: #8793A3;
  font-size: 11px;
}

.asit-members-note svg {
  color: #6483A5;
  flex-shrink: 0;
}

/* Access help */

.asit-access-note {
  max-width: 390px;
  margin-top: 17px;
  padding: 15px 17px;
  border: 1px solid #E1E9F2;
  border-radius: 8px;
  background: #EDF2F8;
  box-shadow:
    inset 5px 6px 14px rgba(15, 41, 74, 0.10),
    inset -5px -5px 12px rgba(255, 255, 255, 0.9);
}

.asit-access-note strong {
  display: block;
  margin-bottom: 6px;
  color: var(--college-navy);
  font-size: 12px;
}

.asit-access-note p {
  margin: 0;
  color: var(--college-muted);
  font-size: 11px;
  line-height: 1.75;
}

/* Book Showcase (One-shot entrance on page open) */

@keyframes asitBookCoverEnter {
  0% {
    opacity: 0;
    transform: translateY(20px) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes asitBookMetaEnter {
  0% {
    opacity: 0;
    transform: translateY(12px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

.asit-bookshelf-area {
  min-width: 0;
  width: 100%;
  padding: 12px 0;
}

.asit-shelf-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 15px;
}

.asit-shelf-heading span:first-child {
  color: var(--college-navy);
  font-size: 12px;
  font-weight: 700;
}

.asit-shelf-heading span:last-child {
  color: #8B97A7;
  font-size: 10px;
  text-align: right;
}

.asit-banner-preview {
  position: relative;
  overflow: hidden;
  width: 100%;
  border: 1px solid #DCE4ED;
  border-radius: 6px;
  background: #F8FAFC;
  box-shadow: 0 14px 35px rgba(15, 41, 74, 0.08);
}

.asit-showcase-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  width: 100%;
  padding: 18px;
}

.asit-showcase-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.asit-showcase-cover-wrap {
  aspect-ratio: 3 / 4;
  width: 100%;
  overflow: hidden;
  border-radius: 4px;
  border: 1px solid #DCE4ED;
  background: #FFFFFF;
  box-shadow: 0 6px 16px rgba(15, 41, 74, 0.08);
  animation: asitBookCoverEnter 0.85s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
}

.asit-showcase-cover-wrap img {
  width: 100%;
  height: 100%;
  max-width: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.asit-showcase-meta {
  display: flex;
  flex-direction: column;
  margin-top: 10px;
  animation: asitBookMetaEnter 0.75s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
}

.asit-showcase-card:nth-child(1) .asit-showcase-cover-wrap {
  animation-delay: 0.2s;
}
.asit-showcase-card:nth-child(2) .asit-showcase-cover-wrap {
  animation-delay: 0.4s;
}
.asit-showcase-card:nth-child(3) .asit-showcase-cover-wrap {
  animation-delay: 0.6s;
}

.asit-showcase-card:nth-child(1) .asit-showcase-meta {
  animation-delay: 0.95s;
}
.asit-showcase-card:nth-child(2) .asit-showcase-meta {
  animation-delay: 1.15s;
}
.asit-showcase-card:nth-child(3) .asit-showcase-meta {
  animation-delay: 1.35s;
}

.asit-showcase-title {
  color: var(--college-navy);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.asit-showcase-author {
  margin-top: 2px;
  color: var(--college-muted);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.asit-showcase-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}

.asit-showcase-read-btn {
  flex: 1;
  height: 30px;
  border: 1px solid #CBD5E1;
  border-radius: 3px;
  background: #FFFFFF;
  color: var(--college-navy);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.asit-showcase-read-btn:hover {
  background: var(--college-blue-soft);
  border-color: var(--college-blue);
}

.asit-showcase-dl-btn {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #CBD5E1;
  border-radius: 3px;
  background: #FFFFFF;
  color: #475569;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.asit-showcase-dl-btn:hover {
  background: var(--college-blue-soft);
  border-color: var(--college-blue);
  color: var(--college-navy);
}

.asit-shelf-caption {
  margin-top: 17px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #8793A3;
  font-size: 10px;
}

.asit-shelf-caption svg {
  color: var(--college-blue);
  flex-shrink: 0;
}

/* Timed Feature Spotlight & Moving Book Cover Shelf */

@keyframes asitSpotlightSlide {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes asitProgressFill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes asitShelfScroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-33.3333%);
  }
}

.asit-live-strip {
  padding: 42px 0;
  background: linear-gradient(180deg, #F1F6FC 0%, #F7F9FC 100%);
  border-top: 1px solid var(--college-line);
  border-bottom: 1px solid var(--college-line);
}

.asit-live-strip-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 28px;
  align-items: stretch;
}

.asit-spotlight-box {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 310px;
  padding: 27px 30px 22px;
  overflow: hidden;
  color: #FFFFFF;
  background:
    radial-gradient(circle at 88% 22%, rgba(65, 151, 239, 0.30), transparent 34%),
    linear-gradient(135deg, #0C2545 0%, #123B68 58%, #15518A 100%);
  border: 1px solid rgba(35, 88, 145, 0.35);
  border-radius: 12px;
  box-shadow: 0 18px 38px rgba(15, 41, 74, 0.14);
}

.asit-spotlight-box::before {
  content: "";
  position: absolute;
  z-index: -1;
  width: 250px;
  height: 250px;
  right: -95px;
  top: 18px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 50%;
  box-shadow: 0 0 0 26px rgba(255,255,255,0.035), 0 0 0 54px rgba(255,255,255,0.025);
}

.asit-spotlight-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.asit-spotlight-code {
  color: #A9D2FF;
  font-family: Consolas, monospace;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
}

.asit-spotlight-tag {
  padding: 6px 10px;
  color: #EAF4FF;
  background: rgba(255,255,255,0.10);
  border: 1px solid rgba(255,255,255,0.19);
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
}

.asit-spotlight-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 118px;
  align-items: center;
  gap: 14px;
  flex: 1;
}

.asit-spotlight-content {
  position: relative;
  z-index: 1;
  max-width: 390px;
  min-height: 94px;
  animation: asitSpotlightSlide 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.asit-spotlight-content h3 {
  margin: 0 0 10px;
  color: #FFFFFF;
  font-size: clamp(19px, 2vw, 23px);
  font-weight: 700;
  letter-spacing: -0.55px;
  line-height: 1.25;
}

.asit-spotlight-content p {
  max-width: 390px;
  margin: 0;
  color: #C6D8EB;
  font-size: 12px;
  line-height: 1.75;
}

.asit-feature-art {
  position: relative;
  width: 112px;
  height: 126px;
  justify-self: center;
  display: grid;
  place-items: center;
}

.asit-feature-art::before,
.asit-feature-art::after {
  content: "";
  position: absolute;
  border-radius: 12px;
  background: rgba(255,255,255,0.10);
  border: 1px solid rgba(255,255,255,0.17);
  transform: rotate(-11deg);
}

.asit-feature-art::before {
  width: 72px;
  height: 94px;
  margin: 11px 0 0 14px;
}

.asit-feature-art::after {
  width: 72px;
  height: 94px;
  margin: -5px 0 0 -12px;
  transform: rotate(8deg);
  background: rgba(92, 171, 245, 0.22);
}

.asit-feature-art-core {
  position: relative;
  z-index: 2;
  width: 70px;
  height: 92px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 14px 11px;
  color: #FFFFFF;
  background: linear-gradient(160deg, #4C9CE8, #2678C8);
  border: 1px solid rgba(255,255,255,0.42);
  border-radius: 8px;
  box-shadow: 0 12px 24px rgba(0,0,0,0.2);
  transform: rotate(-3deg);
}

.asit-feature-art-core span {
  display: block;
  height: 4px;
  border-radius: 4px;
  background: rgba(255,255,255,0.78);
}

.asit-feature-art-core span:nth-child(2) { width: 78%; opacity: .72; }
.asit-feature-art-core span:nth-child(3) { width: 92%; opacity: .52; }
.asit-feature-art-core span:nth-child(4) { width: 58%; opacity: .52; }

.asit-spotlight-controls {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid rgba(255,255,255,0.16);
}

.asit-spotlight-dots {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1;
  max-width: 190px;
}

.asit-spotlight-tab {
  position: relative;
  flex: 1;
  height: 4px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: rgba(255,255,255,0.22);
  overflow: hidden;
  cursor: pointer;
}

.asit-spotlight-tab.is-active .asit-spotlight-progress {
  display: block;
  width: 100%;
  height: 100%;
  background: #77BCFF;
  transform-origin: left center;
  animation: asitProgressFill 4.2s linear forwards;
}

.asit-live-strip:hover .asit-spotlight-progress {
  animation-play-state: paused;
}

.asit-spotlight-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  color: #FFFFFF;
  background: rgba(255,255,255,0.10);
  border: 1px solid rgba(255,255,255,0.20);
  border-radius: 7px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: background .18s ease, transform .18s ease;
}

.asit-spotlight-link:hover {
  color: #FFFFFF;
  background: rgba(255,255,255,0.19);
  transform: translateX(2px);
}

 .asit-shelf-reel {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 310px;
  padding: 23px 23px 19px;
  overflow: hidden;
  color: #FFFFFF;
  background:
    radial-gradient(circle at 90% 8%, rgba(73, 151, 226, 0.23), transparent 35%),
    linear-gradient(145deg, #102B4D 0%, #123B67 62%, #174D7E 100%);
  border: 1px solid rgba(31, 79, 127, 0.45);
  border-radius: 12px;
  box-shadow: 0 18px 38px rgba(15, 41, 74, 0.12);
}

.asit-shelf-reel::after {
  content: "";
  position: absolute;
  z-index: -1;
  width: 230px;
  height: 230px;
  right: -130px;
  bottom: -155px;
  border: 1px solid rgba(255,255,255,0.13);
  border-radius: 50%;
  box-shadow: 0 0 0 24px rgba(255,255,255,0.035), 0 0 0 48px rgba(255,255,255,0.025);
}

.asit-shelf-reel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 7px;
}

.asit-shelf-reel-kicker {
  color: #A9D2FF;
  font-family: Consolas, monospace;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .14em;
}

.asit-shelf-reel-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #B8CDE2;
  font-size: 9px;
}

.asit-shelf-reel-intro {
  margin: 0 0 18px;
  color: #FFFFFF;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -.35px;
}

.asit-shelf-viewport {
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 2px 0 5px;
  mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent);
}

.asit-shelf-track {
  display: flex;
  align-items: stretch;
  gap: 13px;
  width: max-content;
  animation: asitShelfScroll 24s linear infinite;
}

.asit-shelf-track.is-paused {
  animation-play-state: paused;
}

.asit-reel-book {
  width: 112px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 7px;
  color: #FFFFFF;
  border: 1px solid rgba(255,255,255,0.13);
  border-radius: 8px;
  background: rgba(255,255,255,0.075);
  text-align: left;
  cursor: pointer;
  transition: border-color .2s ease, background .2s ease, transform .2s ease;
}

.asit-reel-book:hover {
  border-color: rgba(151, 203, 255, .72);
  background: rgba(255,255,255,.14);
  transform: translateY(-4px);
}

.asit-reel-cover {
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,.2);
  border-radius: 4px;
  background: #FFFFFF;
  margin-bottom: 8px;
  box-shadow: 0 8px 16px rgba(0,0,0,.2);
}

.asit-reel-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.asit-reel-title {
  width: 100%;
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.asit-reel-dept {
  margin-top: 3px;
  color: #B8CDE2;
  font-size: 9px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.asit-shelf-reel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 15px;
  padding-top: 12px;
  border-top: 1px solid rgba(255,255,255,.15);
  color: #B8CDE2;
  font-size: 9px;
}

.asit-shelf-reel-foot strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #FFFFFF;
  font-size: 10px;
}

/* Student Discovery — copy on the left, a complete recessed circle on the right */
.asit-discovery-section {
  --bowl: clamp(380px, 48vw, 620px);
  position: relative;
  overflow: hidden;
  padding: 88px 0 96px;
  background: linear-gradient(180deg, #F7F9FC 0%, #F0F5FA 100%);
  border-top: 1px solid #E3EAF2;
  border-bottom: 1px solid #E3EAF2;
}

.asit-discovery-copy {
  position: relative;
  z-index: 1;
  max-width: min(600px, calc(100vw - var(--bowl) / 2 - 180px));
}

.asit-discovery-intro {
  max-width: 520px;
}

.asit-discovery-kicker {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;
  color: var(--college-blue);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.asit-discovery-kicker::before {
  content: "";
  width: 22px;
  height: 2px;
  background: #E5B900;
}

.asit-discovery-intro h2 {
  margin: 0;
  color: var(--college-navy);
  font-size: clamp(30px, 3.4vw, 42px);
  font-weight: 700;
  letter-spacing: -0.045em;
  line-height: 1.1;
}

.asit-discovery-intro p {
  margin: 16px 0 0;
  color: var(--college-muted);
  font-size: 14px;
  line-height: 1.85;
}

.asit-discovery-stream {
  margin-top: 38px;
  padding-top: 34px;
  border-top: 1px solid rgba(15, 41, 74, 0.10);
}

.asit-discovery-message {
  margin: 0;
  color: #53647A;
  font-size: 15px;
  line-height: 2;
}

.asit-discovery-message strong {
  color: var(--college-navy);
  font-weight: 700;
}

.asit-discovery-message p {
  margin: 0 0 17px;
}

.asit-discovery-message p:first-child {
  color: var(--college-navy);
  font-size: 18px;
  line-height: 1.75;
}

.asit-discovery-message p:last-child {
  margin-bottom: 0;
}

.asit-discovery-closing {
  margin-top: 26px;
  color: var(--college-blue);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.7;
}

/* The circle itself: a bowl with a deeper pit and a thin brand ring */
.asit-discovery-visual {
  position: absolute;
  z-index: 0;
  top: calc(50px - var(--bowl) / 2);
  right: calc(130px - var(--bowl) / 2);
  width: var(--bowl);
  aspect-ratio: 1 / 1;
  pointer-events: none;
}

.asit-bowl,
.asit-bowl-pit {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.asit-bowl {
  inset: 0;
  background: linear-gradient(145deg, #D3DFEC 0%, #E4ECF5 50%, #F5F8FC 100%);
  box-shadow:
    inset 22px 26px 46px rgba(15, 41, 74, 0.22),
    inset 5px 6px 12px rgba(15, 41, 74, 0.14),
    inset -16px -18px 34px rgba(255, 255, 255, 1),
    0 0 0 1px rgba(255, 255, 255, 0.9),
    0 18px 40px rgba(255, 255, 255, 0.7),
    -1px -1px 3px rgba(15, 41, 74, 0.08);
}

.asit-bowl-pit {
  inset: 15.6%;
  background: linear-gradient(145deg, #C4D4E6 0%, #DAE6F1 55%, #EBF2F9 100%);
  box-shadow:
    inset 16px 20px 34px rgba(15, 41, 74, 0.28),
    inset 4px 5px 9px rgba(15, 41, 74, 0.16),
    inset -12px -14px 26px rgba(255, 255, 255, 0.95),
    2px 3px 6px rgba(255, 255, 255, 1),
    -1px -1px 3px rgba(15, 41, 74, 0.10);
}

/* Help and policy */

.asit-help-section {
  padding: 72px 0;
  background: #F3F7FB;
  border-top: 1px solid #E8EDF3;
}

.asit-help-layout {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 45px;
}

.asit-help-heading {
  margin: 0 0 12px;
  color: var(--college-navy);
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.15;
}

.asit-help-description {
  max-width: 470px;
  margin: 0 0 24px;
  color: var(--college-muted);
  font-size: 13px;
  line-height: 1.85;
}

.asit-contact-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.asit-contact-item {
  display: flex;
  align-items: center;
  gap: 11px;
  color: #58677C;
  font-size: 11px;
}

.asit-contact-item svg {
  color: var(--college-blue);
  flex-shrink: 0;
}

.asit-policy-box {
  padding: 24px;
  border: 1px solid #E1E9F2;
  border-radius: 10px;
  background: #EDF2F8;
  box-shadow:
    inset 8px 10px 22px rgba(15, 41, 74, 0.11),
    inset 2px 3px 6px rgba(15, 41, 74, 0.06),
    inset -8px -8px 18px rgba(255, 255, 255, 0.9);
}

.asit-policy-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 13px;
  color: var(--college-navy);
  font-size: 13px;
  font-weight: 700;
}

.asit-policy-heading svg {
  color: var(--college-blue);
  flex-shrink: 0;
}

.asit-policy-box p {
  margin: 0 0 12px;
  color: #748196;
  font-size: 11px;
  line-height: 1.8;
}

.asit-policy-box p:last-child {
  margin-bottom: 0;
}

/* Footer */

.asit-footer {
  padding: 22px 0;
  background: #FFFFFF;
  border-top: 1px solid var(--college-line);
}

.asit-footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.asit-footer-college {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--college-navy);
  font-size: 11px;
  font-weight: 700;
}

.asit-footer-college img {
  width: 29px;
  height: 29px;
  object-fit: contain;
}

.asit-footer-links {
  display: flex;
  align-items: center;
  gap: 19px;
}

.asit-footer-links a {
  color: #7F8B9C;
  font-size: 10px;
  text-decoration: none;
}

.asit-footer-links a:hover {
  color: var(--college-blue);
}

.asit-footer-copy {
  color: #9AA5B3;
  font-size: 10px;
}

/* Login wrapper */

.asit-login-page {
  min-height: 100vh;
  padding: 24px;
  background: #F7F9FC;
  font-family: Arial, Helvetica, sans-serif;
}

.asit-login-header {
  width: min(1050px, 100%);
  margin: 0 auto 20px;
}

.asit-login-back-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 13px;
  color: var(--college-navy);
  background: transparent;
  border: 0;
  border-bottom: 1px solid currentColor;
  border-radius: 0;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.asit-login-content {
  width: min(1050px, 100%);
  min-height: 520px;
  margin: 0 auto;
  padding: 22px;
  border: 1px solid #E5EAF0;
  border-radius: 6px;
  background: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
}

.asit-access-denied {
  width: min(520px, 100%);
  margin: 70px auto;
  padding: 30px;
  border: 1px solid #E5EAF0;
  background: #FFFFFF;
  text-align: center;
}

.asit-access-denied h2 { color: #0F294A; font-size: 20px; }
.asit-access-denied p { color: #718096; font-size: 13px; line-height: 1.7; }

/* Responsive */

@media (max-width: 850px) {
  .asit-hero-layout {
    grid-template-columns: 1fr;
    gap: 35px;
  }

  .asit-hero-copy {
    max-width: 620px;
  }

  .asit-bookshelf-area {
    width: min(650px, 100%);
    margin: 0 auto;
  }

  .asit-live-strip-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .asit-discovery-layout {
    max-width: 680px;
  }

  .asit-discovery-copy {
    max-width: none;
  }

  .asit-discovery-visual {
    position: relative;
    z-index: auto;
    top: auto;
    right: auto;
    width: min(100%, 300px);
    margin: 44px auto 0;
  }

  .asit-help-layout {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}

@media (max-width: 600px) {
  .asit-container {
    width: calc(100% - 32px);
  }

  .asit-header {
    height: 92px;
  }

  .asit-header.is-compact {
    height: 66px;
  }

  .asit-brand-logo,
  .asit-brand-mark {
    width: 58px;
    height: 58px;
  }

  .asit-header.is-compact .asit-brand-logo,
  .asit-header.is-compact .asit-brand-mark {
    width: 37px;
    height: 37px;
  }

  .asit-brand-name {
    font-size: 18px;
  }

  .asit-header.is-compact .asit-brand-name {
    font-size: 13px;
  }

  .asit-brand-description {
    font-size: 9px;
    letter-spacing: 0.5px;
  }

  .asit-header.is-compact .asit-brand-description {
    font-size: 8px;
  }

  .asit-header-actions {
    gap: 0;
  }

  .asit-header-actions .asit-help-link {
    display: none;
  }

  .asit-signin-button {
    min-height: 39px;
    padding: 0 13px;
    font-size: 11px;
  }

  .asit-hero {
    padding: 44px 0 45px;
  }

  .asit-hero-layout {
    gap: 30px;
  }

  .asit-hero-title {
    font-size: 37px;
    letter-spacing: -1.4px;
  }

  .asit-hero-description {
    margin: 16px 0 22px;
    font-size: 13px;
  }

  .asit-hero-actions {
    gap: 10px;
  }

  .asit-members-note {
    align-items: flex-start;
    line-height: 1.6;
  }

  .asit-showcase-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
    padding: 10px;
  }

  .asit-live-strip {
    padding: 30px 0;
  }

  .asit-spotlight-box {
    min-height: 270px;
    padding: 21px 19px 17px;
    border-radius: 10px;
  }

  .asit-spotlight-main {
    grid-template-columns: minmax(0, 1fr) 78px;
    gap: 5px;
  }

  .asit-feature-art {
    width: 76px;
    height: 102px;
    transform: scale(.82);
    transform-origin: center;
  }

  .asit-spotlight-content h3 {
    font-size: 18px;
  }

  .asit-spotlight-content p {
    font-size: 11px;
  }

  .asit-spotlight-controls {
    margin-top: 16px;
    padding-top: 13px;
  }

  .asit-spotlight-link {
    padding: 8px 9px;
    font-size: 10px;
  }

  .asit-shelf-reel {
    min-height: 280px;
    padding: 18px 15px 15px;
    border-radius: 10px;
  }

  .asit-shelf-reel-intro {
    font-size: 15px;
    margin-bottom: 14px;
  }

  .asit-reel-book {
    width: 104px;
    padding: 6px;
  }

  .asit-shelf-reel-foot {
    font-size: 8px;
  }

  .asit-shelf-caption {
    font-size: 9px;
    text-align: center;
  }

  .asit-discovery-section { padding: 56px 0 64px; }
  .asit-discovery-intro h2 { font-size: 25px; }
  .asit-discovery-message { font-size: 13px; line-height: 1.9; }

  .asit-help-section {
    padding: 40px 0;
  }

  .asit-footer-inner {
    align-items: flex-start;
    flex-direction: column;
    gap: 15px;
  }

  .asit-footer-links {
    gap: 14px;
    flex-wrap: wrap;
  }

  .asit-login-page {
    padding: 13px;
  }

  .asit-login-content {
    min-height: 0;
    padding: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .asit-library-page *,
  .asit-login-page * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }

  .asit-showcase-cover-wrap,
  .asit-showcase-meta {
    opacity: 1 !important;
    transform: none !important;
  }
}
`;

/* -------------------------------------------------------------------------- */
/*                         DATA & HELPER COMPONENTS                           */
/* -------------------------------------------------------------------------- */

const FEATURED_BOOKS = [
  {
    id: 'blender-3d',
    title: '3D Environment Design',
    author: 'Abdelilah Hamdani',
    image: '/books/Gemini_Generated_Image_e3zja0e3zja0e3zj.jpg',
  },
  {
    id: 'photorealistic-3d',
    title: '3D Photorealistic Rendering',
    author: 'Jamie Cardoso',
    image: '/books/Gemini_Generated_Image_e3zja0e3zja0e3zj (1).jpg',
  },
  {
    id: 'max-3d',
    title: '3ds Max Speed Modeling',
    author: 'Thomas Mooney',
    image: '/books/Gemini_Generated_Image_5x9wfm5x9wfm5x9w.jpg',
  },
];

const LIBRARY_ACTIONS = [
  {
    id: 'read-download',
    code: '01 / ACCESS',
    title: 'Read online or download course PDFs',
    detail:
      'Open textbooks, lecture notes, and lab manuals directly in your browser or save approved copies for offline study.',
    tag: 'Instant PDF Reader',
  },
  {
    id: 'departments',
    code: '02 / CATALOGUE',
    title: 'Filter by department, course & A–Z shelves',
    detail:
      'Jump straight into Software Engineering, Cyber Security, and Multi Media reading lists organised by module code.',
    tag: '3 Departments',
  },
  {
    id: 'recommendations',
    code: '03 / DISCOVERY',
    title: 'Follow tailored book & topic recommendations',
    detail:
      'Explore related titles and connected technical subjects based on the coursework you open.',
    tag: 'Guided Study',
  },
  {
    id: 'any-device',
    code: '04 / PORTABILITY',
    title: 'Pick up your reading on any device',
    detail:
      'Seamless access across desktop, tablet, and phone using your single ASIT college account.',
    tag: 'Web & Mobile Ready',
  },
];

function CollegeLogo() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (logoFailed) {
    return (
      <div className="asit-brand-mark" aria-hidden="true">
        <Library size={22} />
      </div>
    );
  }

  return (
    <img
      className="asit-brand-logo"
      src="/asit-logo.png"
      alt="College logo"
      onError={() => setLogoFailed(true)}
    />
  );
}

function FooterLogo() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (logoFailed) {
    return <Library size={20} aria-hidden="true" />;
  }

  return (
    <img
      src="/asit-logo.png"
      alt=""
      onError={() => setLogoFailed(true)}
    />
  );
}

function BookShelf({ onOpenBook }: { onOpenBook: () => void }) {
  return (
    <div className="asit-bookshelf-area">
      <div className="asit-shelf-heading">
        <span>Explore your digital library</span>
        <span>ASIT Digital Resources</span>
      </div>

      <div className="asit-banner-preview">
        <div className="asit-showcase-grid">
          {FEATURED_BOOKS.map((book) => (
            <div key={book.id} className="asit-showcase-card">
              <div className="asit-showcase-cover-wrap">
                <img src={book.image} alt={book.title} />
              </div>

              <div className="asit-showcase-meta">
                <span className="asit-showcase-title">{book.title}</span>
                <span className="asit-showcase-author">{book.author}</span>
                <div className="asit-showcase-actions">
                  <button
                    type="button"
                    className="asit-showcase-read-btn"
                    onClick={onOpenBook}
                  >
                    Read
                  </button>
                  <button
                    type="button"
                    className="asit-showcase-dl-btn"
                    aria-label={`Download ${book.title}`}
                    onClick={onOpenBook}
                  >
                    <Download size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="asit-shelf-caption">
        <BookMarked size={14} />
        <span>Your academic resources, organised in one place</span>
      </div>
    </div>
  );
}

function LiveLibraryBar({ onExplore }: { onExplore: () => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const interval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % LIBRARY_ACTIONS.length);
    }, 4200);
    return () => window.clearInterval(interval);
  }, [paused]);

  const current = LIBRARY_ACTIONS[activeIndex];
  const marqueeBooks = [...FEATURED_BOOKS, ...FEATURED_BOOKS, ...FEATURED_BOOKS];

  return (
    <section
      className="asit-live-strip"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="asit-container asit-live-strip-grid">
        <div className="asit-spotlight-box">
          <div className="asit-spotlight-top">
            <span className="asit-spotlight-code">LIBRARY FEATURE&nbsp; / &nbsp;{current.code}</span>
            <span className="asit-spotlight-tag">{current.tag}</span>
          </div>

          <div className="asit-spotlight-main">
            <div key={current.id} className="asit-spotlight-content">
              <h3>{current.title}</h3>
              <p>{current.detail}</p>
            </div>
            <div className="asit-feature-art" aria-hidden="true">
              <div className="asit-feature-art-core">
                <span /><span /><span /><span />
              </div>
            </div>
          </div>

          <div className="asit-spotlight-controls">
            <div
              className="asit-spotlight-dots"
              role="tablist"
              aria-label="Library features"
            >
              {LIBRARY_ACTIONS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={item.title}
                  className={`asit-spotlight-tab ${idx === activeIndex ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  <span className="asit-spotlight-progress" />
                </button>
              ))}
            </div>

            <button
              type="button"
              className="asit-spotlight-link"
              onClick={onExplore}
            >
              Open library <ArrowRight size={13} />
            </button>
          </div>
        </div>

        <div
          className="asit-shelf-reel"
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
        >
          <div>
            <div className="asit-shelf-reel-head">
              <span className="asit-shelf-reel-kicker">A LOOK INSIDE THE LIBRARY</span>
              <span className="asit-shelf-reel-hint">{paused ? 'Paused' : 'Curated titles'} <BookOpen size={12} /></span>
            </div>
            <h3 className="asit-shelf-reel-intro">Discover something worth reading.</h3>
          </div>

          <div className="asit-shelf-viewport">
            <div className={`asit-shelf-track ${paused ? 'is-paused' : ''}`}>
              {marqueeBooks.map((book, idx) => (
                <button
                  key={`${book.id}-${idx}`}
                  type="button"
                  className="asit-reel-book"
                  onClick={onExplore}
                  title={book.title}
                >
                  <div className="asit-reel-cover">
                    <img src={book.image} alt={book.title} />
                  </div>
                  <span className="asit-reel-title">{book.title}</span>
                  <span className="asit-reel-dept">{book.author}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="asit-shelf-reel-foot">
            <span>Books selected for learning and discovery</span>
            <strong>Explore collection <ArrowRight size={12} /></strong>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                              LANDING PAGE                                   */
/* -------------------------------------------------------------------------- */

function FrontDoor({ onLogin, onAdminLogin }: { onLogin: () => void; onAdminLogin: () => void }) {
  const [showAccessHelp, setShowAccessHelp] = useState(false);
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);

  useEffect(() => {
    const updateHeader = () => setIsHeaderCompact(window.scrollY > 70);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    return () => window.removeEventListener('scroll', updateHeader);
  }, []);

  return (
    <main className="asit-library-page">
      <style>{styles}</style>

      {/* Header */}
      <header className={`asit-header ${isHeaderCompact ? 'is-compact' : ''}`}>
        <div className="asit-container asit-header-inner">
          <div className="asit-brand">
            <CollegeLogo />

            <div className="asit-brand-copy">
              <span className="asit-brand-name">ASIT</span>
              <span className="asit-brand-description">
                Digital Resource Library
              </span>
            </div>
          </div>

          <div className="asit-header-actions">
            <a href="#help" className="asit-help-link">
              <HelpCircle size={15} />
              Need help?
            </a>

            <button
              type="button"
              className="asit-signin-button"
              onClick={onAdminLogin}
            >
              Admin sign in <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="asit-hero">
        <div className="asit-container asit-hero-layout">
          <div className="asit-hero-copy">
            <div className="asit-members-label">
              <LockKeyhole size={13} />
              College members only
            </div>

            <h1 className="asit-hero-title">
              Your college library,
              <br />
              <span>anywhere you study.</span>
            </h1>

            <p className="asit-hero-description">
              Access textbooks, course readings and reference materials
              through your college&apos;s digital resource library. Sign in
              with your college account to get started.
            </p>

            <div className="asit-hero-actions">
              <button
                type="button"
                className="asit-signin-button asit-signin-button-large"
                onClick={onLogin}
              >
                Sign in to your library
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="asit-access-link"
                onClick={() => setShowAccessHelp((current) => !current)}
                aria-expanded={showAccessHelp}
              >
                How do I get access?
                <HelpCircle size={14} />
              </button>
            </div>

            {showAccessHelp && (
              <div className="asit-access-note">
                <strong>Access is provided by your college.</strong>
                <p>
                  Student, lecturer and staff accounts are created or managed
                  by authorised college administrators. If you do not have
                  login details, contact the library or IT helpdesk.
                </p>
              </div>
            )}

            <div className="asit-members-note">
              <ShieldCheck size={15} />
              <span>
                For students, lecturers and authorised staff of ASIT.
              </span>
            </div>
          </div>

          <BookShelf onOpenBook={onLogin} />
        </div>
      </section>

      {/* Timed Feature Spotlight & Moving Book Cover Shelf */}
      <LiveLibraryBar onExplore={onLogin} />

      {/* Student Discovery — continuous editorial message */}
      <section className="asit-discovery-section">
        <div className="asit-container">
          <div className="asit-discovery-layout">
            <div className="asit-discovery-copy">
            <div className="asit-discovery-intro">
              <span className="asit-discovery-message" >Student Discovery</span>
              <h2>Built for how you study and explore</h2>
              <p>
                Move from required course readings into tailored book
                recommendations and related topics across the repository—all in
                one calm workspace.
              </p>
            </div>

            <div className="asit-discovery-stream">
              <div className="asit-discovery-message">
                <p>
                  Start with <strong>course and reference materials</strong>,
                  including module textbooks, lecture notes and reference guides.
                  Open resources directly or download approved PDFs for your
                  study sessions.
                </p>
                <p>
                  As your reading develops, discover <strong>book recommendations</strong>{' '}
                  connected to your courses and the subjects you are exploring,
                  making it easier to find useful material for your next assignment
                  or area of interest.
                </p>
                <p>
                  Then follow those ideas into <strong>related topics and books</strong>.
                  Browse beyond your immediate coursework, connect neighbouring
                  subjects and build a broader understanding of your field.
                </p>
              </div>
              <div className="asit-discovery-closing">
                One library. A connected path from course reading to wider discovery.
              </div>
            </div>
            </div>

            <div className="asit-discovery-visual" aria-hidden="true">
              <div className="asit-bowl" />
              <div className="asit-bowl-pit" />
            </div>
          </div>
        </div>
      </section>

      {/* Help and policy */}
      <section className="asit-help-section" id="help">
        <div className="asit-container asit-help-layout">
          <div>
            <span className="asit-discovery-kicker">Help and support</span>
            <h2 className="asit-help-heading">
              Need help accessing the library?
            </h2>

            <p className="asit-help-description">
              If your account is not working or you have not received
              login details, contact the college library or IT helpdesk
              for assistance.
            </p>

            <div className="asit-contact-list">
              <div className="asit-contact-item">
                <Library size={16} />
                <span>Contact the college library desk</span>
              </div>

              <div className="asit-contact-item">
                <Mail size={16} />
                <span>Contact your college IT helpdesk</span>
              </div>

              <div className="asit-contact-item">
                <Phone size={16} />
                <span>Use the official college support contact details</span>
              </div>
            </div>
          </div>

          <div className="asit-policy-box">
            <div className="asit-policy-heading">
              <ShieldCheck size={17} />
              Responsible use of library resources
            </div>

            <p>
              Library materials are provided for educational and
              institutional use. Access is intended for authorised
              students, lecturers and staff.
            </p>

            <p>
              Respect copyright and the usage conditions attached to
              each resource. Do not redistribute, reproduce or share
              protected materials without permission.
            </p>

            <p>
              Your account is for your own use. Keep your sign-in
              credentials private and sign out when using a shared device.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="asit-footer">
        <div className="asit-container asit-footer-inner">
          <div className="asit-footer-college">
            <FooterLogo />
            <span>ASIT Digital Resource Library</span>
          </div>

          <div className="asit-footer-links">
            <a href="#help">Help and support</a>
            <a href="#help">Acceptable use</a>
            <a href="#help">Copyright</a>
          </div>

          <span className="asit-footer-copy">
            For authorised college members
          </span>
        </div>
      </footer>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*                              APPLICATION ROUTING                            */
/* -------------------------------------------------------------------------- */

function MainPortal() {
  const { currentUser } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [loginMode, setLoginMode] = useState<LoginMode>('member');

  if (currentUser && loginMode === 'admin' && currentUser.role !== 'SYSTEM_ADMIN') {
    return (
      <main className="asit-login-page">
        <style>{styles}</style>
        <div className="asit-access-denied" role="alert">
          <h2>Administrator access required</h2>
          <p>This account is not assigned the System Administrator role. Please use an authorised administrator account.</p>
          <p>If this is the wrong account, sign out of the current session before trying another account.</p>
        </div>
      </main>
    );
  }

  if (currentUser) {
    return (
      <>
        {currentUser.role === 'SYSTEM_ADMIN' && <AdminDashboard />}
        {currentUser.role === 'INSTRUCTOR' && <InstructorDashboard />}
        {currentUser.role === 'STUDENT' && <StudentLibrary />}

        <ForceChangePasswordModal />
        <RepositoryFooter />
      </>
    );
  }

  if (showLogin) {
    return (
      <main className="asit-login-page">
        <style>{styles}</style>

        <div className="asit-login-header">
          <button
            type="button"
            className="asit-login-back-button"
            onClick={() => setShowLogin(false)}
          >
            <X size={14} />
            Back to library home
          </button>
        </div>

        <div >
          <LoginScreen mode={loginMode} />
        </div>
      </main>
    );
  }

  return (
    <FrontDoor
      onLogin={() => { setLoginMode('member'); setShowLogin(true); }}
      onAdminLogin={() => { setLoginMode('admin'); setShowLogin(true); }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                                  ROOT PAGE                                  */
/* -------------------------------------------------------------------------- */

export default function HomePage() {
  return (
    <AuthProvider>
      <LibraryProvider>
        <MainPortal />
      </LibraryProvider>
    </AuthProvider>
  );
}
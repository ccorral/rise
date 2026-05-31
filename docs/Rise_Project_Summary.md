# Rise - Coffee Roasting Simulator
## Project Summary

---

## ✅ What We've Accomplished

### Project Definition
- **Name:** Rise
- **Concept:** Educational web app for home roasters to learn roasting mechanics through simulation
- **Target Users:** Aillio Bullet, Behmor, Kaleido, Nucleus Link owners
- **Timeline:** 10-14 weeks for MVP

### Key Decisions Made

| Decision | Outcome |
|----------|---------|
| **App Name** | Rise (references rising temps + Rate of Rise metric) |
| **Data** | 6-8 curated bean profiles (region + processing method) |
| **Controls** | 3 simple sliders: Heat %, Airflow %, Drum Speed % |
| **Physics** | Unified empirical model (inspired by Steven Abbott's work) |
| **Roast Range** | Light → Full City roasts (~390-410°F) |
| **Learning** | 4 scenario-based challenges + scoring system |
| **Storage** | Local (localStorage) — no backend Phase 1 |
| **Community** | Deferred to Phase 2 |

### Bean Database Strategy
**6-8 Distinct Profiles:**
- Africa Washed (e.g., Ethiopian Yirgacheffe)
- Africa Natural (e.g., Kenyan)
- Latin America Washed (e.g., Colombian)
- Latin America Natural (e.g., Brazilian)
- Latin America Honey (e.g., Costa Rican)
- Asia-Pacific (1-2 to be determined)

Each with 1-2 hand-curated reference roasts from Artisan community, Barista Hustle, Sweet Maria's.

### Scenario-Based Learning

Users learn to recognize and recover from real problems:

1. **The Stall** — RoR drops suddenly → diagnose over-cooling → practice recovery
2. **The Heat Spike / Flick** — Accidentally spike heat → catch & correct before uneven roast
3. **Running Late for 1C** — Roasting slowly → accelerate smoothly to hit target time
4. **The Uneven Roast** — Low drum speed + uneven heat → fix via better tumbling

### Technical Decisions

- **Frontend:** React 18, Recharts, Tailwind CSS, Vite
- **Physics Engine:** JavaScript in browser (Web Worker), empirically trained on real roasts
- **Storage:** localStorage/IndexedDB (roast history)
- **No backend** for MVP
- **Credit:** Steven Abbott's open-source physics model (Creative Commons BY)

---

## 📋 MVP Feature Set

### Core Simulation
- ✅ Bean selection (6-8 origins)
- ✅ Preheat mode
- ✅ 3-slider control (Heat, Airflow, Drum Speed)
- ✅ Real-time temperature & RoR curves
- ✅ Dry end & first crack detection
- ✅ Visual color estimation
- ✅ Roast events logging

### Learning & Feedback
- ✅ 4 scenario challenges
- ✅ Scoring system (0-100)
- ✅ Post-roast feedback (specific, actionable)
- ✅ Reference roast comparison (optional overlay)
- ✅ Educational tooltips

### User Data
- ✅ Auto-save roasts (bean, time, temps, controls, score)
- ✅ Roast history view (filter, sort, search)
- ✅ Roast comparison (2 roasts side-by-side)
- ✅ Roast replay (1x, 2x, 4x speed)

### UI/UX
- ✅ Clean, intuitive interface
- ✅ Desktop-first (mobile Phase 2)
- ✅ Real-time graph updates
- ✅ Clear event indicators
- ✅ Accessible controls

---

## 🎯 Success Metrics

### Physics Engine
- [ ] Roast curves match real roasts within ±10%
- [ ] First crack detection works 90%+ of time
- [ ] User can see direct cause-effect of control adjustments

### User Engagement
- [ ] 50%+ of users return for 3+ roasts
- [ ] Users report improved roasting understanding
- [ ] Scenarios feel achievable and educational

### Technical
- [ ] Page load <3 seconds
- [ ] 60 FPS simulation
- [ ] No data loss on refresh
- [ ] Works on Chrome, Safari, Firefox, Edge

---

## 📁 Documentation Created

1. **VirtualRoastApp_Requirements.md** — Full detailed requirements (prose version)
2. **VirtualRoastApp_Requirements_Claude_Code.md** — Code-optimized requirements (for Claude Code)
3. **This Document** — Project summary & next steps

---

## 🚀 Next Steps

### Immediate (Week 1-2)
- [ ] Finalize remaining open questions (see below)
- [ ] Create technical architecture document
- [ ] Design database schemas (beans, roasts)
- [ ] Build UI mockups / wireframes
- [ ] Extract reference roasts from Artisan community

### Short Term (Week 3-6)
- [ ] Implement React frontend UI
- [ ] Build physics engine in TypeScript
- [ ] Implement bean selection & preheat
- [ ] Build roast simulation loop
- [ ] Integrate Recharts for curves

### Mid Term (Week 7-10)
- [ ] Event detection (dry end, 1C)
- [ ] Scoring system
- [ ] 4 scenario challenges
- [ ] Roast history & persistence
- [ ] Educational tooltips & feedback

### Later (Week 11-14)
- [ ] Testing & refinement
- [ ] Performance optimization
- [ ] UI polish
- [ ] Documentation
- [ ] Soft launch to beta testers

---

## ❓ Remaining Open Questions

**Optional clarifications (can be decided during development):**

1. **Scenario Difficulty:** Start with Medium, or have Easy/Medium/Hard tiers?
2. **Audio Cues:** Audio for first crack, or visual-only feedback?
3. **Tutorial:** Full guided tutorial on startup, or contextual tooltips only?
4. **Simulation Speed:** Real-time only, or allow 2x/4x speed-up?
5. **Mobile Priority:** Desktop-first with Phase 2 mobile, or mobile-responsive from day 1?

---

## 🔗 Resources

- **Steven Abbott's Physics:** stevenabbott.co.uk/practical-mechanical/Coffee-Roasting.php
- **Barista Hustle Virtual Roasting App:** baristahustle.com/research-papers/the-virtual-coffee-roasting-app/
- **Artisan (Roasting Software):** artisan-scope.org
- **Home Roasting Community:** home-barista.com, r/roasting, coffeeaddict.net

---

## 📝 Notes

- **No trademark conflicts:** "Rise" is clear for roasting simulator apps
- **Physics approach:** Empirically trained on real roasts (not pure thermodynamics)
- **Target audience alignment:** Home roasters familiar with RoR and manual control
- **Educational focus:** Scenario-based learning is the key differentiator
- **Scope is tight:** 6-8 beans, 3 controls, 4 scenarios = achievable in 10-14 weeks

---

## Ready to Build

**All major decisions locked. Requirements documented. Next phase: Technical architecture & development kickoff.**

**Current Date:** May 31, 2026  
**Last Updated:** May 31, 2026

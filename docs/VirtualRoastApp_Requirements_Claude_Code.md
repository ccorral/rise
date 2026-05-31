# Virtual Coffee Roasting Simulator - Requirements

**Status:** MVP Phase 1  
**Updated:** May 31, 2026

---

## Quick Reference

| Aspect | Decision |
|--------|----------|
| **Data** | 6-8 bean profiles (region + processing) |
| **Controls** | 3 sliders: Heat %, Airflow %, Drum Speed % |
| **Physics** | Unified model (inspired by Steven Abbott) |
| **Roast Range** | Light → Full City (~390-410°F) |
| **Scenarios** | 4 challenge modes (Stall, Flick, Late 1C, Uneven) |
| **Storage** | Local (localStorage) |
| **Timeline** | 10-14 weeks |

---

## Executive Summary

Educational web app where users virtually roast coffee beans. They select an origin, manually control heat/airflow/drum speed in real-time, and learn roasting mechanics through realistic physics and scenario-based challenges.

**Target Users:** Home roasters (Aillio Bullet, Behmor, Kaleido, Nucleus Link)

---

## 1. Bean Database (MVP)

### 6-8 Core Bean Profiles

Organized by **Region + Processing Method:**

```
Africa
├── Washed (e.g., Ethiopian Yirgacheffe-style)
└── Natural (e.g., Kenyan natural-style)

Latin America
├── Washed (e.g., Colombian-style)
├── Natural (e.g., Brazilian natural-style)
└── Honey (e.g., Costa Rican honey-processed)

Asia-Pacific (1-2 optional)
└── [to be determined]
```

### Bean Profile Data Structure

```javascript
{
  id: "eth_yirgacheffe_washed",
  name: "Ethiopia Yirgacheffe (Washed)",
  region: "Ethiopia",
  processing: "Washed",
  
  characteristics: {
    density: 0.82,           // g/cm³
    moisture: 12.0,          // %
    heatCapacity: 1200       // J/kg·K
  },
  
  roastMetrics: {
    dryEnd: { mean: 3.5, stdDev: 0.3 },           // minutes
    firstCrack: {
      time: { mean: 11.3, stdDev: 0.5 },
      temp: { mean: 388, stdDev: 5 }              // °F
    },
    ror: {
      atDryEnd: { mean: 8.2, stdDev: 1.1 },       // °F/min
      atFirstCrack: { mean: 12.5, stdDev: 2.0 }
    }
  },
  
  flavorProfile: {
    light: ["floral", "tea-like", "bright acidity"],
    medium: ["fruit", "balanced", "body"]
  },
  
  referenceRoasts: [
    {
      roasterName: "Artisan Community",
      machine: "Aillio Bullet R1",
      curve: { /* full curve data */ }
    }
  ]
}
```

### Data Sources
- Artisan community roasts (manually reviewed)
- Barista Hustle forum contributions
- Sweet Maria's roasting notes

---

## 2. Physics Engine

### Inspiration
Prof. Steven Abbott's open-source Coffee Roasting simulator  
License: Creative Commons BY  
Website: stevenabbott.co.uk/practical-mechanical/Coffee-Roasting.php

### Unified Model Approach
- Single physics model across all home roaster types
- Empirically calibrated using real roast data (not pure thermodynamics)
- Machine-specific variants in Phase 2

### Core Equations

**Bean Temperature Progression:**
```
Bean Temp(t+1) = Bean Temp(t) + ΔT

where ΔT depends on:
  - Heat power (0-100%)
  - Airflow (0-100%)
  - Drum speed (0-100%)
  - Moisture content (% remaining)
  - ΔT = (Drum Temp - Bean Temp) + (Inlet Temp - Bean Temp)
```

**Rate of Rise (RoR):**
```
RoR = ΔBeanTemp / ΔTime  (°F/min or °C/min)
```

### Simulation Loop
- **Update Frequency:** 60 FPS (simulation tick every ~16ms)
- **Display Frequency:** Update curves every 1 second
- **Heat Transfer:** Conduction (drum) + Convection (airflow)
- **Moisture Loss:** Decreases heat capacity during drying phase (0-4 min)

---

## 3. Controls (MVP)

### Three Adjustable Sliders

```
Heat Power:    0-100%  (affects energy input)
Airflow:       0-100%  (affects convection cooling & air mixing)
Drum Speed:    0-100%  (affects bean tumbling & conduction)
```

### Control Responsiveness
- Heat changes take 5-10 seconds to noticeably affect bean temp
- Airflow changes are more immediate (~3-5 sec)
- Drum speed affects heat transfer efficiency continuously

### Slider Behavior
- All sliders are continuous (not discrete steps like Bullet R1)
- User can adjust during roast at any time
- Changes logged in roast history

---

## 4. Roast Phases

### Preheat
- User sets target temp (160-310°C)
- Machine auto-heats; display shows progress
- User clicks "Charge" when ready

### Drying Phase (0-4 min)
- Moisture loss dominates
- Expected RoR: 3-8°F/min
- Dry end detected when moisture < 1%

### Development Phase (4 min - First Crack)
- Active roasting, color development begins
- Expected RoR: 8-15°F/min
- Maillard reactions intensify (320-380°F)

### Post-1C Phase
- First crack detected automatically
- Development time critical for flavor
- Target: 1.5-2.5 min for light roasts
- Expected RoR: 5-10°F/min

### Drop/End
- User manually stops roast (no automatic cutoff)
- Cooling phase begins
- Final data logged

---

## 5. Events & Detection

### Dry End (Auto-Detected)
```javascript
Detection Logic:
- Moisture drops below 1%
- RoR curve stabilizes after initial spike
- Typically 3.5 ± 0.5 minutes
- User receives visual cue + tooltip
```

### First Crack (Auto-Detected + Manual Override)
```javascript
Detection Logic:
- Bean temp approaches ~385-390°F
- RoR increases (structural changes in bean)
- Predict based on RoR trajectory
- Confirm with audio cue + visual alert
- User can manually mark if prediction is wrong
```

### Visual Indicators
- **Timer:** MM:SS (starts at 00:00 with charge)
- **Bean Temp:** Displayed in °F/°C
- **RoR:** Updated every 1 second
- **Color Estimate:** Light Yellow → City Brown → etc.

---

## 6. Scenario-Based Learning Challenges

### Goal
Teach users to **recognize and recover from** real roasting problems.

### Scenario 1: The Stall

**Setup:**
- Normal roast until ~5-6 min
- RoR suddenly drops to 2°F/min
- Cause: Airflow too high (cooling effect)

**Challenge:** Diagnose & fix within 1 minute
- Increase heat? Or decrease airflow?

**Success Condition:**
- RoR returns to 8-12°F/min within 60 sec

**Learning Outcome:**
- Understand airflow cooling effect
- Practice troubleshooting mindset
- Real roasting: "Why did my RoR tank?"

---

### Scenario 2: The Heat Spike / Flick

**Setup:**
- Roasting normally at ~8 min
- Heat accidentally spikes to 100%
- Cause: User overshoot/mistake

**Challenge:** Catch & correct before uneven roast
- Must reduce heat within 10-15 sec
- Too slow → beans overshoot (uneven color)

**Success Condition:**
- Heat back to sensible level (40-70%) within 15 sec

**Learning Outcome:**
- Feel machine responsiveness
- Understand consequences of overcorrection
- Real roasting: "Oops, I spiked heat!"

---

### Scenario 3: Running Late for First Crack

**Setup:**
- Roast is slow (low heat/airflow)
- Approaching target 1C time (12 min)
- Can't just spike heat → must balance smoothly

**Challenge:** Hit 1C by target time without overshoot
- Target: 1C at 11:50-12:10 @ 385-395°F

**Success Condition:**
- First crack within window
- RoR stable (not erratic)

**Learning Outcome:**
- Timing judgment
- Momentum vs. control tradeoff
- Real roasting: "I'm running behind schedule!"

---

### Scenario 4: The Uneven Roast

**Setup:**
- Minimal drum speed + uneven heat early roast
- Feedback: "Your beans roasting unevenly — some light, some dark"

**Challenge:** Improve drum speed & heat consistency
- Achieve even color by 1C

**Success Condition:**
- Bean color variance < 15% at 1C

**Learning Outcome:**
- Drum speed importance for evenness
- Consistency beats aggressive curves
- Real roasting: "Why are some beans darker?"

---

## 7. Scoring System

### Free Roast Mode Score (0-100)

**Accuracy (30 pts):** Did you hit roast level target?
- Exact ±15 sec: 30 pts
- ±30 sec: 25 pts
- ±1 min: 15 pts
- >1 min: 5 pts

**Smoothness (20 pts):** Control quality?
- Smooth curve, minimal corrections: 20 pts
- Minor fluctuations, recovers: 15 pts
- Erratic adjustments: 5 pts

**Development (20 pts):** Adequate post-1C time?
- 1.5-2.5 min (light): 20 pts
- 1-1.5 or 2.5-3 min: 15 pts
- <1 or >3 min: 5 pts

**Decision Quality (20 pts):** Controls match bean type?
- Light roast: Smooth curve, good development, origin preserved: 20 pts
- Medium roast: Balanced heat, sweet spot: 20 pts
- Suboptimal approach: 5 pts

**Bonus (±10 pts):**
- Matches reference roast: +10 pts

### Scenario Mode Score
- Simple pass/fail + time taken
- Focus on learning, not optimization

---

## 8. User Interface Components

### Main Roast Screen
```
┌─────────────────────────────────────┐
│ ROAST: Colombia Antioquia La Azucena│
├─────────────────────────────────────┤
│ TIMER: 05:23                        │
│ Bean Temp: 285°F    RoR: +9.2°F/min │
│ Status: Drying Phase (1/4)          │
├─────────────────────────────────────┤
│ [Temperature Curve Graph]           │
│ [RoR Curve Graph]                   │
├─────────────────────────────────────┤
│ Heat:     [========|] 65%           │
│ Airflow:  [====|====] 45%           │
│ Drum:     [==========|] 80%         │
├─────────────────────────────────────┤
│ Events:                             │
│ • Dry End: 03:42 @ 182°F           │
│ • 1C: [pending]                    │
│ • Color: Light Yellow              │
├─────────────────────────────────────┤
│ [Pause] [Reset]                    │
└─────────────────────────────────────┘
```

### Post-Roast Screen
- Summary stats (time, temps, roast level)
- Score breakdown (30/30/20/20 points)
- Feedback (2-3 good points + 1-2 improvements)
- Comparison option (vs reference roast)
- Save roast button

### Roast History
- List view with filters (bean, date, score, level)
- Thumbnail curve preview
- Compare button (2-roast side-by-side)
- Replay button (4x speed available)

---

## 9. Technical Stack

### Frontend
- **Framework:** React 18+
- **Charting:** Recharts (real-time curves)
- **Styling:** Tailwind CSS
- **State:** React hooks (useState, useReducer)
- **Build:** Vite

### Physics Engine
- **Location:** Browser (Web Worker for performance)
- **Language:** JavaScript/TypeScript
- **Loop:** Tick every 16ms (60 FPS), display every 1000ms
- **Algorithm:** Empirical heat transfer model (trained on real roasts)

### Data Storage
- **Local:** localStorage / IndexedDB (roast history)
- **Static:** JSON beans database (bundled with app)
- **No backend** (Phase 1)

---

## 10. Data Persistence

### Saved Roast Schema

```javascript
{
  id: "roast_20260531_001",
  timestamp: "2026-05-31T14:30:00Z",
  
  bean: {
    id: "col_antioquia_azucena",
    name: "Colombia Antioquia La Azucena"
  },
  
  roastData: {
    totalTime: 642,           // seconds
    finalBeanTemp: 391,       // °F
    dryEndTime: 198,
    dryEndTemp: 185,
    firstCrackTime: 642,      // null if not reached
    firstCrackTemp: 388,
    roastLevel: "City",
    developmentPercent: 0,
    
    curve: [
      { time: 0, beanTemp: 70, ror: 0 },
      { time: 1, beanTemp: 82, ror: 12 },
      // ... 600+ points
    ]
  },
  
  controls: [
    { time: 0, heat: 100, airflow: 30, drum: 70 },
    { time: 60, heat: 95, airflow: 30, drum: 70 },
    // ... control history
  ],
  
  score: {
    total: 78,
    accuracy: 25,
    smoothness: 18,
    development: 16,
    decision: 14,
    bonus: 5
  },
  
  feedback: "Good dry end timing! Next time, smooth post-1C.",
  flavorPrediction: ["chocolate", "citrus", "balanced"]
}
```

---

## 11. Success Criteria

### Functional
- [ ] Curves match real roasts within ±10%
- [ ] 1C detection works 90%+ of time
- [ ] Scenario learning objectives clear & achievable
- [ ] Users understand control impact in real-time

### User Experience
- [ ] 50%+ users return for 3+ roasts
- [ ] Users report improved roasting understanding
- [ ] No data loss on refresh/close
- [ ] Mobile responsive (Phase 2 priority)

### Technical
- [ ] Page load <3 sec
- [ ] Smooth curves (no lag)
- [ ] Works on Chrome, Safari, Firefox, Edge (latest 2 versions)

---

## 12. Phase 1 Checklist

### Features
- [ ] Bean selection UI (6-8 origins)
- [ ] Preheat mode
- [ ] Roast simulation (3 sliders)
- [ ] Real-time curves (Bean Temp, RoR)
- [ ] Event detection (Dry End, 1C)
- [ ] Roast scoring (0-100)
- [ ] 4 scenario challenges
- [ ] Roast history (save, list, compare, replay)
- [ ] Reference roast overlay (optional)
- [ ] Educational tooltips

### Data
- [ ] Bean profiles (6-8 with metrics)
- [ ] Reference roasts (1-2 per bean)
- [ ] Physics model calibrated
- [ ] localStorage schema defined

### Testing
- [ ] Physics curves validated vs real data
- [ ] Scenario objectives are achievable
- [ ] UI responsive & intuitive
- [ ] No console errors
- [ ] Performance >30 FPS during roast

---

## 13. Glossary

| Term | Definition |
|------|-----------|
| **Dry End** | Moment when surface moisture removed (~3-4 min); transition to development |
| **First Crack (1C)** | Audible popping; beans expand from internal pressure; ~380-400°F |
| **Rate of Rise (RoR)** | Temperature change per minute (°F/min); roasting speed indicator |
| **Development Time** | Duration from 1C to drop (end); crucial for flavor |
| **Maillard Reaction** | Chemical browning ~320-390°F; sweet, complex flavors |
| **Roast Level** | Light (City), Medium (Full City); determined by temp & color |
| **Bean Temp (BT)** | Temperature at bean center; primary metric |
| **Drum Temp (DT)** | Roasting drum temperature; drives conduction |
| **Chaff** | Paper-like bean skin removed during roast |
| **Green Coffee** | Unroasted coffee bean |

---

## 14. Open Questions (Optional)

1. **Scenario Difficulty:** Medium difficulty from start, or Easy/Medium/Hard?
2. **Audio Cues:** Audio for first crack or visual-only?
3. **Tutorial:** Guided tutorial or contextual tooltips only?
4. **Simulation Speed:** Real-time only or 2x/4x speed-up option?
5. **Mobile First:** Desktop-first (Phase 2 mobile) or mobile-first?

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-05-31 | MVP requirements finalized with user feedback |
| 0.1 | 2026-05-31 | Initial draft |

---

**Ready to build:** Core requirements locked. Physics engine approach defined. MVP scope clear.  
**Next step:** Technical architecture & data modeling.
